package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.AuthProvider;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;

import java.time.LocalDateTime;
import java.util.List;

public record UserResponse(
        Long id,
        String email,
        String phone,
        String fullName,
        String avatarUrl,
        String deliveryAddress,
        AuthProvider authProvider,
        UserRole role,
        List<UserRole> roles,
        UserStatus status,
        int reputationScore,
        LocalDateTime createdAt
) {
    public static UserResponse fromEntity(User user) {
        return fromEntity(user, null);
    }

    public static UserResponse fromProfile(User user) {
        return fromEntity(user, user.getDeliveryAddress());
    }

    private static UserResponse fromEntity(User user, String deliveryAddress) {
        List<UserRole> assignedRoles = user.getRoles().stream()
                .map(role -> UserRole.valueOf(role.getName()))
                .toList();
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getPhone(),
                user.getFullName(),
                user.getAvatarUrl(),
                deliveryAddress,
                user.getAuthProvider(),
                user.getRole(),
                assignedRoles,
                user.getStatus(),
                user.getReputationScore(),
                user.getCreatedAt()
        );
    }
}
