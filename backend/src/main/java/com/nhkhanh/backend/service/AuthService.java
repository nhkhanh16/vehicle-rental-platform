package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.LoginRequest;
import com.nhkhanh.backend.dto.LoginResponse;
import com.nhkhanh.backend.dto.RegisterRequest;
import com.nhkhanh.backend.dto.UserResponse;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.exception.DuplicateResourceException;
import com.nhkhanh.backend.repository.UserRepository;
import com.nhkhanh.backend.security.JwtService;
import com.nhkhanh.backend.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    @Transactional
    public UserResponse register(RegisterRequest request) {
        UserRole role = request.role() == null ? UserRole.RENTER : request.role();
        if (role != UserRole.RENTER && role != UserRole.HOST) {
            throw new IllegalArgumentException("Registration role must be RENTER or HOST");
        }

        validatePasswordLength(request.password());
        String email = request.email().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new DuplicateResourceException("Email is already registered");
        }

        String phone = request.phone() == null || request.phone().isBlank() ? null : request.phone().strip();
        User user = new User(email, passwordEncoder.encode(request.password()), phone, request.fullName().strip(), role);
        try {
            return UserResponse.fromEntity(userRepository.saveAndFlush(user));
        } catch (DataIntegrityViolationException ex) {
            if (ex.getMostSpecificCause() instanceof SQLException sqlException
                    && "23505".equals(sqlException.getSQLState())) {
                throw new DuplicateResourceException("Email or phone is already registered");
            }
            throw ex;
        }
    }

    public LoginResponse login(LoginRequest request) {
        validatePasswordLength(request.password());
        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(request.email(), request.password())
        );
        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        return new LoginResponse(jwtService.generateToken(principal.user().getId()), "Bearer",
                UserResponse.fromEntity(principal.user()));
    }

    private void validatePasswordLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Password must not exceed 72 bytes");
        }
    }
}

