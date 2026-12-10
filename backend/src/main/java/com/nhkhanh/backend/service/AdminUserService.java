package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.AdminUserRequest;
import com.nhkhanh.backend.dto.UserResponse;
import com.nhkhanh.backend.entity.Account;
import com.nhkhanh.backend.entity.Role;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.DuplicateResourceException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.AccountRepository;
import com.nhkhanh.backend.repository.BookingRepository;
import com.nhkhanh.backend.repository.RoleRepository;
import com.nhkhanh.backend.repository.UserRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class AdminUserService {
    private final UserRepository users;
    private final NotificationService notifications;
    private final AccountRepository accounts;
    private final RoleRepository roles;
    private final BookingRepository bookings;
    private final VehicleRepository vehicles;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public List<UserResponse> list(String query, UserRole role, UserStatus status) {
        String normalized = query == null ? "" : query.strip().toLowerCase(Locale.ROOT);
        return users.findAllForAdmin().stream()
                .filter(user -> role == null || user.hasRole(role))
                .filter(user -> status == null || user.getStatus() == status)
                .filter(user -> normalized.isEmpty() || matches(user, normalized))
                .map(UserResponse::fromEntity)
                .toList();
    }

    @Transactional
    public UserResponse create(Long actorId, AdminUserRequest request) {
        requireActiveAdmin(findLockedUser(actorId));
        if (request.phone() == null) {
            throw new IllegalArgumentException("Vui lòng nhập số điện thoại.");
        }
        String password = request.password();
        if (password == null || password.isBlank() || password.length() < 8
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte.");
        }
        requireAvailablePhone(request.phone(), null);
        Role role = findRole(request.role());
        try {
            Account account = accounts.save(new Account(request.phone(), passwordEncoder.encode(password)));
            User user = new User(account, request.fullName(), request.email(), null, role);
            return UserResponse.fromEntity(users.saveAndFlush(user));
        } catch (DataIntegrityViolationException conflict) {
            throw translatePhoneConflict(conflict);
        }
    }

    @Transactional
    public UserResponse update(Long actorId, Long targetId, AdminUserRequest request) {
        User target = lockTargetForAdmin(actorId, targetId);
        if (request.password() != null) {
            throw new IllegalArgumentException("Biểu mẫu chỉnh sửa chỉ cập nhật hồ sơ và vai trò.");
        }
        if (request.phone() == null && (target.getPhone() != null || target.getPasswordHash() != null)) {
            throw new IllegalArgumentException("Vui lòng nhập số điện thoại.");
        }
        requireAvailablePhone(request.phone(), target.getPhone());

        if (!target.hasRole(request.role())) {
            changeRole(actorId, target, request);
        }
        target.getAccount().changePhone(request.phone());
        target.updateProfile(request.fullName(), request.email(), target.getAvatarUrl(), target.getDeliveryAddress());
        try {
            users.flush();
        } catch (DataIntegrityViolationException conflict) {
            throw translatePhoneConflict(conflict);
        }
        return UserResponse.fromEntity(target);
    }

    @Transactional
    public UserResponse updateStatus(Long actorId, Long targetId, UserStatus status) {
        if (status != UserStatus.ACTIVE && status != UserStatus.SUSPENDED) {
            throw new IllegalArgumentException("Only ACTIVE and SUSPENDED account statuses can be set here");
        }
        User target = lockTargetForAdmin(actorId, targetId);
        if (actorId.equals(targetId)) {
            throw new BookingConflictException("Administrators cannot change their own account status");
        }

        if (target.hasRole(UserRole.ADMIN) && target.getStatus() == UserStatus.ACTIVE
                && status == UserStatus.SUSPENDED && users.countActiveWithRole(UserRole.ADMIN.name()) <= 1) {
            throw new BookingConflictException("The last active administrator cannot be suspended");
        }
        if (target.getStatus() == UserStatus.BANNED) {
            throw new BookingConflictException("Banned accounts cannot be changed through this endpoint");
        }

        target.getAccount().changeStatus(status);
        notifications.create(target, "ACCOUNT_STATUS", "Trạng thái tài khoản đã thay đổi",
                status == UserStatus.ACTIVE ? "Tài khoản của bạn đã được mở khóa."
                        : "Tài khoản của bạn đã bị tạm khóa.",
                "USER", target.getId());
        return UserResponse.fromEntity(target);
    }

    private void changeRole(Long actorId, User target, AdminUserRequest request) {
        if (actorId.equals(target.getId())) {
            throw new BookingConflictException("Quản trị viên không thể tự đổi vai trò.");
        }
        if (target.getStatus() == UserStatus.BANNED) {
            throw new BookingConflictException("Tài khoản bị cấm không thể đổi vai trò.");
        }
        if (request.role() != UserRole.HOST && vehicles.existsByHostId(target.getId())) {
            throw new BookingConflictException("Tài khoản đã có xe cần giữ vai trò chủ xe.");
        }
        if (!request.role().canRentVehicles() && bookings.existsByRenterId(target.getId())) {
            throw new BookingConflictException("Tài khoản có lịch sử đặt xe cần giữ quyền thuê xe.");
        }
        if ((request.role() == UserRole.ADMIN || request.role() == UserRole.STAFF)
                && (request.phone() == null || target.getPasswordHash() == null)) {
            throw new BookingConflictException("Tài khoản nội bộ cần có số điện thoại và mật khẩu để đăng nhập.");
        }
        target.changeRole(findRole(request.role()));
    }

    private Role findRole(UserRole role) {
        return roles.findByName(role.name())
                .orElseThrow(() -> new IllegalStateException("Missing account role: " + role));
    }

    private void requireAvailablePhone(String phone, String currentPhone) {
        if (phone != null && !Objects.equals(phone, currentPhone) && users.existsByAccountPhone(phone)) {
            throw phoneConflict();
        }
    }

    private RuntimeException translatePhoneConflict(DataIntegrityViolationException conflict) {
        if (conflict.getMostSpecificCause() instanceof SQLException error && "23505".equals(error.getSQLState())) {
            return phoneConflict();
        }
        return conflict;
    }

    private DuplicateResourceException phoneConflict() {
        return new DuplicateResourceException("Số điện thoại này đã được dùng cho một tài khoản khác.");
    }

    private User lockTargetForAdmin(Long actorId, Long targetId) {
        if (actorId <= targetId) {
            User actor = findLockedUser(actorId);
            requireActiveAdmin(actor);
            return actorId.equals(targetId) ? actor : findLockedUser(targetId);
        }
        User target = findLockedUser(targetId);
        requireActiveAdmin(findLockedUser(actorId));
        return target;
    }

    private User findLockedUser(Long userId) {
        return users.findLockedById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
    }

    private void requireActiveAdmin(User actor) {
        if (actor.getStatus() != UserStatus.ACTIVE || !actor.hasRole(UserRole.ADMIN)) {
            throw new AccessDeniedException("Only active administrators can manage accounts");
        }
    }

    private boolean matches(User user, String query) {
        return contains(user.getFullName(), query)
                || contains(user.getPhone(), query)
                || contains(user.getEmail(), query);
    }

    private boolean contains(String value, String query) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(query);
    }
}
