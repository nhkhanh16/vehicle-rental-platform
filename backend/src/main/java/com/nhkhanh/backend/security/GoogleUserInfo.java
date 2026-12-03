package com.nhkhanh.backend.security;

public record GoogleUserInfo(
        String subject,
        String email,
        boolean emailVerified,
        String fullName,
        String avatarUrl
) {
}
