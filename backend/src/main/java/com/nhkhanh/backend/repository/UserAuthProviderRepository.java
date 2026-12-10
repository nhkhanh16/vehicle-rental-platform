package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.AuthProvider;
import com.nhkhanh.backend.entity.UserAuthProvider;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserAuthProviderRepository extends JpaRepository<UserAuthProvider, Long> {
    @EntityGraph(attributePaths = {"account", "account.user", "account.user.assignedRole", "account.authProviders"})
    Optional<UserAuthProvider> findByProviderAndProviderUserId(AuthProvider provider, String providerUserId);
}
