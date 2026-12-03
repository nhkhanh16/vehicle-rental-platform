package com.nhkhanh.backend.security;

import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserStatus;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;

public record UserPrincipal(User user) implements UserDetails {
    @Override
    public String getUsername() {
        if (user.getPhone() != null) {
            return user.getPhone();
        }
        if (user.getEmail() != null) {
            return user.getEmail();
        }
        return String.valueOf(user.getId());
    }

    @Override
    public String getPassword() {
        return user.getPasswordHash();
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return user.getRoles().stream()
                .map(role -> new SimpleGrantedAuthority("ROLE_" + role.getName()))
                .toList();
    }

    @Override
    public boolean isEnabled() {
        return user.getStatus() == UserStatus.ACTIVE;
    }

    public boolean supportsPasswordLogin() {
        return user.getAccount() != null
                && user.getAccount().getPhone() != null
                && user.getAccount().getPasswordHash() != null;
    }
}
