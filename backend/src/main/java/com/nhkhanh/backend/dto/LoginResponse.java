package com.nhkhanh.backend.dto;

public record LoginResponse(String accessToken, String tokenType, UserResponse user) {
    @Override
    public String toString() {
        return "LoginResponse[tokenType=" + tokenType + "]";
    }
}

