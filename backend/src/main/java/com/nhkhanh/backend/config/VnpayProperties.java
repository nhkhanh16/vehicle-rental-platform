package com.nhkhanh.backend.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app.payment.vnpay")
@Getter
@Setter
public class VnpayProperties {
    private String tmnCode = "";
    private String hashSecret = "";
    private String payUrl = "https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html";
    private String returnUrl = "http://localhost:3000/payments/vnpay-return";
    private String adminPayoutReturnUrl = "http://localhost:3000/admin/payments";

    public boolean isConfigured() {
        return tmnCode != null && !tmnCode.isBlank()
                && hashSecret != null && !hashSecret.isBlank()
                && payUrl != null && !payUrl.isBlank()
                && returnUrl != null && !returnUrl.isBlank();
    }
}
