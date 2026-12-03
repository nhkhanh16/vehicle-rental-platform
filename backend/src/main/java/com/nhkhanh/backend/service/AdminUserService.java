package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.UserResponse;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AdminUserService {
    private final UserRepository users;
    private final NotificationService notifications;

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
    public UserResponse updateStatus(Long actorId, Long targetId, UserStatus status) {
        if (status != UserStatus.ACTIVE && status != UserStatus.SUSPENDED) {
            throw new IllegalArgumentException("Only ACTIVE and SUSPENDED account statuses can be set here");
        }
        User actor;
        User target;
        if (actorId.equals(targetId)) {
            actor = findLockedUser(actorId);
            requireActiveAdmin(actor);
            throw new BookingConflictException("Administrators cannot change their own account status");
        }
        if (actorId < targetId) {
            actor = findLockedUser(actorId);
            target = findLockedUser(targetId);
        } else {
            target = findLockedUser(targetId);
            actor = findLockedUser(actorId);
        }
        requireActiveAdmin(actor);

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

    private User findLockedUser(Long userId) {
        return users.findLockedById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
    }

    private void requireActiveAdmin(User actor) {
        if (actor.getStatus() != UserStatus.ACTIVE || !actor.hasRole(UserRole.ADMIN)) {
            throw new AccessDeniedException("Only active administrators can manage account status");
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
