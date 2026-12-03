package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.dto.KycReviewRequest;
import com.nhkhanh.backend.dto.UserDocumentResponse;
import com.nhkhanh.backend.entity.DocumentType;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.VerificationStatus;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.KycImageStorage;
import com.nhkhanh.backend.service.KycService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Validated
public class KycController {
    private final KycService kyc;

    public KycController(KycService kyc) {
        this.kyc = kyc;
    }

    @GetMapping("/users/me/kyc-documents")
    public List<UserDocumentResponse> listMine(@AuthenticationPrincipal UserPrincipal principal) {
        return kyc.listMine(principal.user().getId());
    }

    @PostMapping(value = "/users/me/kyc-documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<UserDocumentResponse> submit(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam DocumentType docType,
            @RequestParam String docNumber,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate expiryDate,
            @RequestPart("frontImage") @NotNull MultipartFile frontImage,
            @RequestPart("backImage") @NotNull MultipartFile backImage
    ) {
        return ResponseEntity.status(201).body(kyc.submit(principal.user().getId(), docType, docNumber,
                expiryDate, frontImage, backImage));
    }

    @GetMapping("/admin/kyc-documents")
    public List<UserDocumentResponse> listForReview(
            @RequestParam(required = false) VerificationStatus status
    ) {
        return kyc.listForReview(status);
    }

    @PatchMapping("/admin/kyc-documents/{id}/review")
    public UserDocumentResponse review(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody KycReviewRequest request
    ) {
        return kyc.review(principal.user().getId(), id, request);
    }

    @GetMapping("/kyc-documents/{id}/images/{side}")
    public ResponseEntity<byte[]> loadImage(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @PathVariable String side
    ) {
        boolean adminOrStaff = principal.user().hasRole(UserRole.ADMIN) || principal.user().hasRole(UserRole.STAFF);
        KycImageStorage.ImageContent image = kyc.loadImage(principal.user().getId(), adminOrStaff, id, side);
        return ResponseEntity.ok()
                .contentType(image.mediaType())
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(image.bytes());
    }
}
