package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.VerificationStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record KycReviewRequest(
        @NotNull VerificationStatus status,
        @Size(max = 500) String rejectionReason
) {
}
