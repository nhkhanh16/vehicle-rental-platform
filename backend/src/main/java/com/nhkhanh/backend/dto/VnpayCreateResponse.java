package com.nhkhanh.backend.dto;

import java.math.BigDecimal;

public record VnpayCreateResponse(
        Long paymentId,
        Long bookingId,
        String txnRef,
        BigDecimal amount,
        String paymentUrl
) {
}
