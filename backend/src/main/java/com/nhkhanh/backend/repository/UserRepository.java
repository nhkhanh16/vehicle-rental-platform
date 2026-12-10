package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.List;

public interface UserRepository extends JpaRepository<User, Long> {
    @EntityGraph(attributePaths = {"account", "assignedRole", "account.authProviders"})
    Optional<User> findWithAuthDetailsById(Long id);

    Optional<User> findByAccountId(Long accountId);

    @Query("""
            SELECT DISTINCT u FROM User u
            JOIN FETCH u.account a
            JOIN FETCH u.assignedRole
            LEFT JOIN FETCH a.authProviders
            WHERE a.phone = :phone
            """)
    Optional<User> findByPhoneWithAuthDetails(@Param("phone") String phone);

    boolean existsByAccountPhone(String phone);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u JOIN FETCH u.account WHERE u.id = :id")
    Optional<User> findLockedById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"account", "assignedRole", "account.authProviders"})
    @Query("SELECT DISTINCT u FROM User u ORDER BY u.createdAt DESC, u.id DESC")
    List<User> findAllForAdmin();

    @Query("""
            SELECT COUNT(DISTINCT u.id) FROM User u
            JOIN u.assignedRole r
            JOIN u.account a
            WHERE r.name = :role AND a.status = com.nhkhanh.backend.entity.UserStatus.ACTIVE
            """)
    long countActiveWithRole(@Param("role") String role);
}
