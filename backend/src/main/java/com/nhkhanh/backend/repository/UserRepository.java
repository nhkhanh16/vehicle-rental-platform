package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    @EntityGraph(attributePaths = {"account", "roles", "account.authProviders"})
    Optional<User> findWithAuthDetailsById(Long id);

    @Query("""
            SELECT DISTINCT u FROM User u
            JOIN FETCH u.account a
            LEFT JOIN FETCH u.roles
            LEFT JOIN FETCH a.authProviders
            WHERE a.phone = :phone
            """)
    Optional<User> findByPhoneWithAuthDetails(@Param("phone") String phone);

    boolean existsByAccountPhone(String phone);
}
