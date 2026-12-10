package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.dto.AdminUserRequest;
import com.nhkhanh.backend.dto.UserResponse;
import com.nhkhanh.backend.dto.UserStatusRequest;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.AdminUserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/users")
@RequiredArgsConstructor
public class AdminUserController {
    private final AdminUserService users;

    @GetMapping
    public List<UserResponse> listUsers(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) UserRole role,
            @RequestParam(required = false) UserStatus status
    ) {
        return users.list(query, role, status);
    }

    @PostMapping
    public ResponseEntity<UserResponse> createUser(@AuthenticationPrincipal UserPrincipal principal,
                                                    @Valid @RequestBody AdminUserRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(users.create(principal.user().getId(), request));
    }

    @PutMapping("/{id}")
    public UserResponse updateUser(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id,
                                   @Valid @RequestBody AdminUserRequest request) {
        return users.update(principal.user().getId(), id, request);
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<UserResponse> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UserStatusRequest request
    ) {
        return ResponseEntity.ok(users.updateStatus(principal.user().getId(), id, request.status()));
    }
}
