package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.Objects;

@Entity
@Table(name = "users")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false, unique = true)
    private Account account;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "contact_email", length = 150)
    private String contactEmail;

    @Column(name = "avatar_url", length = 500)
    private String avatarUrl;

    @Column(name = "delivery_address", length = 300)
    private String deliveryAddress;

    @Column(name = "reputation_score", nullable = false)
    private int reputationScore = 100;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "role_id", nullable = false)
    private Role assignedRole;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public User(Account account, String fullName, String contactEmail, String avatarUrl, Role role) {
        this.account = account;
        this.fullName = fullName;
        this.contactEmail = contactEmail;
        this.avatarUrl = avatarUrl;
        this.assignedRole = Objects.requireNonNull(role);
        this.reputationScore = 100;
    }

    public boolean hasRole(UserRole role) {
        return getRole() == role;
    }

    public void changeRole(Role role) {
        this.assignedRole = Objects.requireNonNull(role);
    }

    public void updateProfile(String fullName, String contactEmail, String avatarUrl, String deliveryAddress) {
        this.fullName = fullName;
        this.contactEmail = contactEmail;
        this.avatarUrl = avatarUrl;
        this.deliveryAddress = deliveryAddress;
    }

    /*
     * These convenience accessors ease migration of old service/DTO code.
     * Authentication data is owned by Account, not stored in users.
     * Prefer accessing getAccount() explicitly in new code.
     */
    @Transient
    public String getEmail() {
        return contactEmail;
    }

    @Transient
    public String getPhone() {
        return account == null ? null : account.getPhone();
    }

    @Transient
    public String getPasswordHash() {
        return account == null ? null : account.getPasswordHash();
    }

    @Transient
    public UserStatus getStatus() {
        return account == null ? null : account.getStatus();
    }

    @Transient
    public AuthProvider getAuthProvider() {
        if (account == null || account.getAuthProviders().isEmpty()) {
            return AuthProvider.LOCAL;
        }
        return account.getAuthProviders().get(0).getProvider();
    }

    @Transient
    public String getProviderId() {
        if (account == null || account.getAuthProviders().isEmpty()) {
            return null;
        }
        return account.getAuthProviders().get(0).getProviderUserId();
    }

    @Transient
    public UserRole getRole() {
        return UserRole.valueOf(assignedRole.getName());
    }
}
