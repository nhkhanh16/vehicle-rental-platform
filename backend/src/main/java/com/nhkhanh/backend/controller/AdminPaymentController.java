package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.AdminPaymentSummaryResponse;
import com.nhkhanh.backend.dto.AdminTransactionResponse;
import com.nhkhanh.backend.dto.ApprovePayoutRequest;
import com.nhkhanh.backend.dto.PaymentResponse;
import com.nhkhanh.backend.dto.VnpayCreateResponse;
import com.nhkhanh.backend.dto.VnpayResultResponse;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/payments")
@RequiredArgsConstructor
@Tag(name = "Admin Payments", description = "Quản lý dòng tiền, sổ cái giao dịch và duyệt chi trả chủ xe")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
public class AdminPaymentController {
    private final PaymentService paymentService;

    @GetMapping("/summary")
    @Operation(summary = "Tổng hợp 4 chỉ số dòng tiền trên Dashboard Admin")
    public AdminPaymentSummaryResponse summary() {
        return paymentService.getAdminSummary();
    }

    @GetMapping("/transactions")
    @Operation(summary = "Tra cứu sổ cái giao dịch với bộ lọc")
    public List<AdminTransactionResponse> transactions(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String bookingCode,
            @RequestParam(required = false) String gatewayTxId) {
        return paymentService.listAdminTransactions(type, status, bookingCode, gatewayTxId);
    }

    @PostMapping("/transactions/{txId}/approve")
    @Operation(summary = "Admin xác nhận đã chuyển khoản chi trả chủ xe (Test nhanh / Thủ công)")
    public PaymentResponse approveManual(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long txId,
            @RequestBody(required = false) ApprovePayoutRequest request) {
        String ref = request == null ? null : request.gatewayTransactionId();
        return paymentService.approvePayoutManual(txId, ref, principal.user());
    }

    @PostMapping("/transactions/{txId}/vnpay")
    @Operation(summary = "Tạo URL VNPay Sandbox để mô phỏng quyết toán chủ xe")
    public VnpayCreateResponse createPayoutVnpay(
            @PathVariable Long txId,
            HttpServletRequest httpRequest) {
        return paymentService.createAdminPayoutVnpay(txId, extractClientIp(httpRequest));
    }

    @GetMapping("/vnpay/return")
    @Operation(summary = "Xác thực Return URL VNPay Sandbox cho lệnh quyết toán mô phỏng")
    public VnpayResultResponse verifyPayoutVnpayReturn(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam Map<String, String> params) {
        return paymentService.verifyAdminPayoutVnpayReturn(params, principal.user());
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
