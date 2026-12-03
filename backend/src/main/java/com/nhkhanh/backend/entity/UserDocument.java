package com.nhkhanh.backend.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_documents")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserDocument {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "doc_type", nullable = false, length = 30)
    private DocumentType docType;

    @Column(name = "doc_number", nullable = false, length = 50)
    private String docNumber;

    @Column(name = "front_image_url", nullable = false, length = 500)
    private String frontImageKey;

    @Column(name = "back_image_url", nullable = false, length = 500)
    private String backImageKey;

    @Column(name = "expiry_date")
    private LocalDate expiryDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 20)
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public UserDocument(User user, DocumentType docType, String docNumber, LocalDate expiryDate) {
        this.user = user;
        this.docType = docType;
        this.docNumber = docNumber;
        this.expiryDate = expiryDate;
        this.frontImageKey = "pending";
        this.backImageKey = "pending";
        this.verificationStatus = VerificationStatus.PENDING;
    }

    public void setImageKeys(String frontImageKey, String backImageKey) {
        this.frontImageKey = frontImageKey;
        this.backImageKey = backImageKey;
    }

    public void review(User reviewer, VerificationStatus status, String reason, LocalDateTime reviewedAt) {
        this.reviewedBy = reviewer;
        this.verificationStatus = status;
        this.rejectionReason = reason;
        this.reviewedAt = reviewedAt;
    }
}
