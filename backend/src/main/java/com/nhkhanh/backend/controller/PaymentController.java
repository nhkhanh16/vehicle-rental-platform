package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.HostEarningItemResponse;
import com.nhkhanh.backend.dto.PaymentRequest;
import com.nhkhanh.backend.dto.PaymentResponse;
import com.nhkhanh.backend.dto.VnpayCreateRequest;
import com.nhkhanh.backend.dto.VnpayCreateResponse;
import com.nhkhanh.backend.dto.VnpayResultResponse;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/payments")
@RequiredArgsConstructor
@Tag(name = "Payments", description = "Đặt cọc và thanh toán VNPay cho đơn thuê")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
public class PaymentController {
    private final PaymentService paymentService;

    @Value("${app.payment.simulation-enabled}")
    private boolean simulationEnabled;

    @GetMapping("/config")
    public Map<String, Boolean> config() {
        return Map.of(
                "simulationEnabled", simulationEnabled,
                "vnpayEnabled", paymentService.isVnpayEnabled()
        );
    }

    @GetMapping("/pending")
    public java.util.List<PaymentResponse> pending() {
        requireSimulation();
        return paymentService.listPending();
    }

    @PostMapping
    @Operation(summary = "Tạo hoặc lấy lại giao dịch cọc mô phỏng của khách thuê")
    public PaymentResponse create(@AuthenticationPrincipal UserPrincipal principal,
                                  @Valid @RequestBody PaymentRequest request) {
        requireSimulation();
        return paymentService.createMock(request, principal.user().getId());
    }

    @PostMapping("/mock")
    @Operation(summary = "Thanh toán cọc nhanh (Test) để chốt đơn ngay")
    public PaymentResponse quickMock(@AuthenticationPrincipal UserPrincipal principal,
                                     @Valid @RequestBody VnpayCreateRequest request) {
        return paymentService.quickMockDeposit(request.bookingId(), principal.user().getId());
    }

    @GetMapping("/host/earnings")
    @Operation(summary = "Danh sách doanh thu các chuyến đã hoàn tất của chủ xe")
    public java.util.List<HostEarningItemResponse> hostEarnings(@AuthenticationPrincipal UserPrincipal principal) {
        return paymentService.listHostEarnings(principal.user().getId());
    }

    @PostMapping("/host/payout-requests")
    @Operation(summary = "Chủ xe gửi yêu cầu rút tiền cho chuyến đi đã hoàn tất")
    public PaymentResponse requestHostPayout(@AuthenticationPrincipal UserPrincipal principal,
                                             @Valid @RequestBody VnpayCreateRequest request) {
        return paymentService.requestHostPayout(request.bookingId(), principal.user().getId());
    }

    @PostMapping("/vnpay")
    @Operation(summary = "Tạo URL thanh toán cọc VNPay cho khách thuê")
    public VnpayCreateResponse createVnpay(@AuthenticationPrincipal UserPrincipal principal,
                                           @Valid @RequestBody VnpayCreateRequest request,
                                           HttpServletRequest httpRequest) {
        return paymentService.createVnpayPayment(
                request.bookingId(),
                principal.user().getId(),
                extractClientIp(httpRequest)
        );
    }

    @GetMapping("/vnpay/return")
    @Operation(summary = "Xác thực kết quả VNPay Return URL và chốt cọc nếu hợp lệ")
    public VnpayResultResponse verifyVnpayReturn(@AuthenticationPrincipal UserPrincipal principal,
                                                 @RequestParam Map<String, String> params) {
        return paymentService.verifyVnpayReturn(params, principal.user().getId());
    }

    @GetMapping("/vnpay/ipn")
    @Operation(summary = "Webhook IPN server-to-server từ VNPay", security = {})
    public Map<String, String> vnpayIpn(@RequestParam Map<String, String> params) {
        return paymentService.handleVnpayIpn(params);
    }

    @PostMapping("/{id}/mock-confirm")
    @Operation(summary = "Admin xác nhận đã nhận cọc mô phỏng")
    public PaymentResponse confirmMock(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        requireSimulation();
        return paymentService.confirmMock(id, principal.user());
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private void requireSimulation() {
        if (!simulationEnabled) throw new ResourceNotFoundException("Payment simulation is disabled");
    }
}
