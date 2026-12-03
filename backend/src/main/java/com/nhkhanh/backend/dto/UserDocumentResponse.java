package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.UserDocument;
import com.nhkhanh.backend.entity.DocumentType;
import com.nhkhanh.backend.entity.VerificationStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record UserDocumentResponse(
        Long id,
        Long userId,
        String userName,
        DocumentType docType,
        String docNumber,
        String frontImageUrl,
        String backImageUrl,
        LocalDate expiryDate,
        VerificationStatus verificationStatus,
        String rejectionReason,
        LocalDateTime createdAt,
        LocalDateTime reviewedAt
) {
    public static UserDocumentResponse fromEntity(UserDocument document) {
        String imageBase = "/api/v1/kyc-documents/" + document.getId() + "/images/";
        return new UserDocumentResponse(
                document.getId(),
                document.getUser().getId(),
                document.getUser().getFullName(),
                document.getDocType(),
                document.getDocNumber(),
                imageBase + "front",
                imageBase + "back",
                document.getExpiryDate(),
                document.getVerificationStatus(),
                document.getRejectionReason(),
                document.getCreatedAt(),
                document.getReviewedAt()
        );
    }
}
