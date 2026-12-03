package com.nhkhanh.backend.security;

public interface GoogleTokenVerifier {
    GoogleUserInfo verifyIdToken(String idToken);
}
