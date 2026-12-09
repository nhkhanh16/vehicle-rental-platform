package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.GoogleLoginRequest;
import com.nhkhanh.backend.dto.LoginRequest;
import com.nhkhanh.backend.dto.LoginResponse;
import com.nhkhanh.backend.dto.RegisterRequest;
import com.nhkhanh.backend.dto.UserResponse;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.AuthService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {
    private final AuthService authService;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/admin/login")
    public LoginResponse adminLogin(@Valid @RequestBody LoginRequest request) {
        return authService.loginAdmin(request);
    }

    @PostMapping("/google")
    public LoginResponse googleLogin(@Valid @RequestBody GoogleLoginRequest request) {
        return authService.loginWithGoogle(request);
    }

    @GetMapping("/me")
    @SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
    public UserResponse me(@AuthenticationPrincipal UserPrincipal principal) {
        return UserResponse.fromProfile(principal.user());
    }
}
