package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.PaymentRequest;
import com.nhkhanh.backend.dto.PaymentResponse;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/payments")
@RequiredArgsConstructor
@Tag(name = "Payments", description = "Đặt cọc mô phỏng cho đơn thuê")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
public class PaymentController {
    private final PaymentService paymentService;

    @Value("${app.payment.simulation-enabled}")
    private boolean simulationEnabled;

    @PostMapping
    @Operation(summary = "Tạo hoặc lấy lại giao dịch cọc mô phỏng của khách thuê")
    public PaymentResponse create(@AuthenticationPrincipal UserPrincipal principal,
                                  @Valid @RequestBody PaymentRequest request) {
        requireSimulation();
        return paymentService.createMock(request, principal.user().getId());
    }

    @PostMapping("/{id}/mock-confirm")
    @Operation(summary = "Admin xác nhận đã nhận cọc mô phỏng")
    public PaymentResponse confirmMock(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        requireSimulation();
        return paymentService.confirmMock(id, principal.user());
    }

    private void requireSimulation() {
        if (!simulationEnabled) throw new ResourceNotFoundException("Payment simulation is disabled");
    }
}
