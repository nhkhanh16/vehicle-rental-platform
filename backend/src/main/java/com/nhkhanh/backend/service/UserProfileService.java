package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.HostEnrollmentRequest;
import com.nhkhanh.backend.dto.UserProfileRequest;
import com.nhkhanh.backend.dto.UserResponse;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;
import com.nhkhanh.backend.exception.DuplicateResourceException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.RoleRepository;
import com.nhkhanh.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.sql.SQLException;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class UserProfileService {
    private final UserRepository users;
    private final VehicleImageStorage images;
    private final RoleRepository roles;

    @Transactional
    public UserResponse update(Long userId, UserProfileRequest request, MultipartFile avatar) {
        User user = lockActiveUser(userId);
        validatePhone(user, request.phone());
        if (request.removesAvatar() && avatar != null) {
            throw new IllegalArgumentException("Chỉ chọn một thao tác thay hoặc xóa ảnh đại diện.");
        }

        String previousAvatar = user.getAvatarUrl();
        String avatarUrl = previousAvatar;
        if (avatar != null) {
            avatarUrl = images.storeAvatar(avatar);
        } else if (request.removesAvatar()) {
            avatarUrl = null;
        }
        if (!Objects.equals(previousAvatar, avatarUrl)) {
            images.deleteAvatarAfterCommit(previousAvatar);
        }

        user.getAccount().changePhone(request.phone());
        user.updateProfile(request.fullName(), request.email(), avatarUrl, request.deliveryAddress());
        return flushProfile(user);
    }

    @Transactional
    public UserResponse enrollHost(Long userId, HostEnrollmentRequest request) {
        User user = lockActiveUser(userId);
        if (user.hasRole(UserRole.HOST)) {
            return UserResponse.fromProfile(user);
        }
        if (!user.hasRole(UserRole.RENTER)) {
            throw new AccessDeniedException("Tài khoản này không thể đăng ký làm chủ xe.");
        }
        validatePhone(user, request.phone());
        var hostRole = roles.findByName(UserRole.HOST.name())
                .orElseThrow(() -> new IllegalStateException("Missing account role: HOST"));
        user.getAccount().changePhone(request.phone());
        user.updateProfile(request.fullName(), user.getEmail(), user.getAvatarUrl(), request.deliveryAddress());
        user.changeRole(hostRole);
        return flushProfile(user);
    }

    private User lockActiveUser(Long userId) {
        User user = users.findLockedById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hồ sơ."));
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new AccessDeniedException("Tài khoản không hoạt động.");
        }
        return user;
    }

    private void validatePhone(User user, String phone) {
        if (phone == null && (user.getPhone() != null || user.getPasswordHash() != null)) {
            throw new IllegalArgumentException("Vui lòng nhập số điện thoại thay thế.");
        }
        if (phone != null && !Objects.equals(phone, user.getPhone()) && users.existsByAccountPhone(phone)) {
            throw phoneAlreadyUsed();
        }
    }

    private UserResponse flushProfile(User user) {
        try {
            users.flush();
        } catch (DataIntegrityViolationException conflict) {
            if (conflict.getMostSpecificCause() instanceof SQLException error && "23505".equals(error.getSQLState())) {
                throw phoneAlreadyUsed();
            }
            throw conflict;
        }
        return UserResponse.fromProfile(user);
    }

    private DuplicateResourceException phoneAlreadyUsed() {
        return new DuplicateResourceException("Số điện thoại này đã được dùng cho một tài khoản khác.");
    }
}
