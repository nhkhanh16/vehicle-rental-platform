package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.KycReviewRequest;
import com.nhkhanh.backend.dto.UserDocumentResponse;
import com.nhkhanh.backend.entity.DocumentType;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserDocument;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;
import com.nhkhanh.backend.entity.VerificationStatus;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.UserDocumentRepository;
import com.nhkhanh.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Service
@RequiredArgsConstructor
public class KycService {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final UserRepository users;
    private final UserDocumentRepository documents;
    private final KycImageStorage images;
    private final NotificationService notifications;

    @Transactional(readOnly = true)
    public void requireApprovedDocuments(Long userId) {
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        var approvedTypes = documents.findAllByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                .filter(document -> document.getVerificationStatus() == VerificationStatus.APPROVED)
                .filter(document -> document.getExpiryDate() == null || !document.getExpiryDate().isBefore(today))
                .map(UserDocument::getDocType)
                .collect(java.util.stream.Collectors.toSet());
        if (!approvedTypes.containsAll(java.util.Set.of(DocumentType.CITIZEN_ID, DocumentType.DRIVER_LICENSE))) {
            throw new BookingConflictException("Vui lòng vào Hồ sơ để xác minh giấy tờ cá nhân trước khi đặt xe. CCCD và bằng lái xe cần còn hạn.");
        }
    }

    @Transactional(readOnly = true)
    public List<UserDocumentResponse> listMine(Long userId) {
        return documents.findAllByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                .map(UserDocumentResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<UserDocumentResponse> listForReview(VerificationStatus status) {
        List<UserDocument> result = status == null
                ? documents.findAllByOrderByCreatedAtDescIdDesc()
                : documents.findAllByVerificationStatusOrderByCreatedAtAscIdAsc(status);
        return result.stream().map(UserDocumentResponse::fromEntity).toList();
    }

    @Transactional
    public UserDocumentResponse submit(Long userId, DocumentType docType, String docNumber,
                                       LocalDate expiryDate, MultipartFile frontImage, MultipartFile backImage) {
        User user = users.findLockedById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        if (user.getStatus() != UserStatus.ACTIVE || !user.getRole().canRentVehicles()) {
            throw new AccessDeniedException("Only active renters and hosts can submit verification documents");
        }

        String normalizedNumber = docNumber == null ? "" : docNumber.strip();
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        if (!normalizedNumber.matches("[0-9]{9,15}") || (expiryDate != null && expiryDate.isBefore(today))) {
            throw new IllegalArgumentException("Check the document number and expiry date");
        }
        boolean hasUsableDocument = documents.findAllByUserIdAndDocTypeOrderByCreatedAtDescIdDesc(userId, docType)
                .stream()
                .anyMatch(existing -> existing.getVerificationStatus() == VerificationStatus.PENDING
                        || (existing.getVerificationStatus() == VerificationStatus.APPROVED
                        && (existing.getExpiryDate() == null || !existing.getExpiryDate().isBefore(today))));
        if (hasUsableDocument) {
            throw new BookingConflictException("A pending or valid approved document of this type already exists");
        }

        UserDocument document = documents.saveAndFlush(new UserDocument(user, docType, normalizedNumber, expiryDate));
        KycImageStorage.StoredPair pair;
        try {
            pair = images.storePair(document.getId(), frontImage, backImage);
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to store verification images", ex);
        }
        document.setImageKeys(pair.frontKey(), pair.backKey());
        try {
            return UserDocumentResponse.fromEntity(documents.saveAndFlush(document));
        } catch (RuntimeException ex) {
            try {
                images.delete(pair);
            } catch (IOException cleanupError) {
                ex.addSuppressed(cleanupError);
            }
            throw ex;
        }
    }

    @Transactional
    public UserDocumentResponse review(Long reviewerId, Long documentId, KycReviewRequest request) {
        User reviewer = users.findLockedById(reviewerId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + reviewerId));
        if (reviewer.getStatus() != UserStatus.ACTIVE
                || (!reviewer.hasRole(UserRole.ADMIN) && !reviewer.hasRole(UserRole.STAFF))) {
            throw new AccessDeniedException("Only active administrators and staff can review documents");
        }
        if (request.status() == VerificationStatus.PENDING) {
            throw new IllegalArgumentException("A review must approve or reject the document");
        }

        UserDocument document = documents.findForUpdateById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with id: " + documentId));
        if (document.getVerificationStatus() != VerificationStatus.PENDING) {
            throw new BookingConflictException("This document is no longer pending review");
        }
        if (request.status() == VerificationStatus.REJECTED
                && (request.rejectionReason() == null || request.rejectionReason().isBlank())) {
            throw new IllegalArgumentException("A rejection reason is required");
        }
        if (request.status() == VerificationStatus.APPROVED && document.getExpiryDate() != null
                && document.getExpiryDate().isBefore(LocalDate.now(BUSINESS_ZONE))) {
            throw new BookingConflictException("Expired documents cannot be approved");
        }

        String reason = request.status() == VerificationStatus.REJECTED
                ? request.rejectionReason().strip()
                : null;
        document.review(reviewer, request.status(), reason, LocalDateTime.now(BUSINESS_ZONE));
        notifications.create(document.getUser(), "KYC_REVIEWED", "Kết quả xác minh giấy tờ cá nhân",
                request.status() == VerificationStatus.APPROVED
                        ? "Giấy tờ cá nhân của bạn đã được duyệt."
                        : "Một giấy tờ cá nhân của bạn bị từ chối. Lý do từ chối là " + reason,
                "USER_DOCUMENT", document.getId());
        return UserDocumentResponse.fromEntity(document);
    }

    @Transactional(readOnly = true)
    public KycImageStorage.ImageContent loadImage(Long requesterId, boolean isAdminOrStaff,
                                                   Long documentId, String side) {
        UserDocument document = documents.findWithUsersById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with id: " + documentId));
        if (!isAdminOrStaff && !document.getUser().getId().equals(requesterId)) {
            throw new ResourceNotFoundException("Document not found with id: " + documentId);
        }
        String imageKey = switch (side) {
            case "front" -> document.getFrontImageKey();
            case "back" -> document.getBackImageKey();
            default -> throw new ResourceNotFoundException("Document image not found");
        };
        try {
            return images.load(imageKey);
        } catch (IOException ex) {
            throw new ResourceNotFoundException("Document image not found");
        }
    }
}
