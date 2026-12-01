package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.AuthProvider;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;

import java.time.LocalDateTime;

public record UserResponse(
        Long id,
        String email,
        String phone,
        String fullName,
        String avatarUrl,
        AuthProvider authProvider,
        UserRole role,
        UserStatus status,
        int reputationScore,
        LocalDateTime createdAt
) {
    public static UserResponse fromEntity(User user) {
        return new UserResponse(
                user.getId(), user.getEmail(), user.getPhone(), user.getFullName(), user.getAvatarUrl(),
                user.getAuthProvider(), user.getRole(), user.getStatus(), user.getReputationScore(), user.getCreatedAt()
        );
    }
}

