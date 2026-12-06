package com.nhkhanh.backend.dto;

import java.math.BigDecimal;

public record AdminPaymentSummaryResponse(
        BigDecimal totalInflow,
        BigDecimal escrowHeld,
        BigDecimal totalOutflowCompleted,
        BigDecimal totalOutflowPending,
        BigDecimal netRevenue
) {
}
