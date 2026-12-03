package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.DocumentType;
import com.nhkhanh.backend.entity.UserDocument;
import com.nhkhanh.backend.entity.VerificationStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserDocumentRepository extends JpaRepository<UserDocument, Long> {
    @EntityGraph(attributePaths = "user")
    List<UserDocument> findAllByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    @EntityGraph(attributePaths = "user")
    List<UserDocument> findAllByOrderByCreatedAtDescIdDesc();

    @EntityGraph(attributePaths = "user")
    List<UserDocument> findAllByVerificationStatusOrderByCreatedAtAscIdAsc(VerificationStatus status);

    List<UserDocument> findAllByUserIdAndDocTypeOrderByCreatedAtDescIdDesc(Long userId, DocumentType docType);

    @EntityGraph(attributePaths = {"user", "reviewedBy"})
    Optional<UserDocument> findWithUsersById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT d FROM UserDocument d WHERE d.id = :id")
    Optional<UserDocument> findForUpdateById(@Param("id") Long id);
}
