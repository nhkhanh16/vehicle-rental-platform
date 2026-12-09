package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.Set;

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

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "user_roles",
        joinColumns = @JoinColumn(name = "user_id"),
        inverseJoinColumns = @JoinColumn(name = "role_id")
    )
    private Set<Role> roles = new LinkedHashSet<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public User(Account account, String fullName, String contactEmail, String avatarUrl) {
        this.account = account;
        this.fullName = fullName;
        this.contactEmail = contactEmail;
        this.avatarUrl = avatarUrl;
        this.reputationScore = 100;
    }

    public void addRole(Role role) {
        roles.add(role);
    }

    public void removeRole(Role role) {
        roles.remove(role);
    }

    public boolean hasRole(UserRole role) {
        return roles.stream().anyMatch(r -> r.getName().equals(role.name()));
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

    /*
     * Legacy single-role accessor. New authorization code should use getRoles()
     * because one profile may hold both RENTER and HOST.
     */
    @Transient
    public UserRole getRole() {
        if (hasRole(UserRole.ADMIN)) return UserRole.ADMIN;
        if (hasRole(UserRole.STAFF)) return UserRole.STAFF;
        if (hasRole(UserRole.HOST)) return UserRole.HOST;
        if (hasRole(UserRole.RENTER)) return UserRole.RENTER;
        return null;
    }
}
