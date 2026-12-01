package com.nhkhanh.backend.security;

import com.nhkhanh.backend.entity.AuthProvider;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserStatus;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

public record UserPrincipal(User user) implements UserDetails {
    @Override
    public String getUsername() {
        return user.getEmail();
    }

    @Override
    public String getPassword() {
        return user.getPasswordHash();
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
    }

    @Override
    public boolean isEnabled() {
        return user.getStatus() == UserStatus.ACTIVE;
    }

    public boolean supportsPasswordLogin() {
        return user.getAuthProvider() == AuthProvider.LOCAL && user.getPasswordHash() != null;
    }
}

