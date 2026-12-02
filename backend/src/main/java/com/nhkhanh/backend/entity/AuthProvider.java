package com.nhkhanh.backend.entity;

public enum AuthProvider {
    // LOCAL is retained for compatibility with existing login/security code;
    // local credentials are stored on Account, not in user_auth_providers.
    LOCAL,
    GOOGLE,
    FACEBOOK
}
