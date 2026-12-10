package com.nhkhanh.backend.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.util.Set;

@Component
@ConfigurationProperties(prefix = "app.payment.vnpay")
@Getter
@Setter
public class VnpayProperties {
    private static final Set<String> SANDBOX_HOSTS = Set.of("sandbox.vnpayment.vn", "sandbox.vnpaytest.vn");

    private String tmnCode = "";
    private String hashSecret = "";
    private String payUrl = "https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html";
    private String returnUrl = "http://localhost:3000/payments/vnpay-return";
    private String adminPayoutReturnUrl = "http://localhost:3000/payments/payout-return";

    public boolean isConfigured() {
        return tmnCode != null && !tmnCode.isBlank()
                && hashSecret != null && !hashSecret.isBlank()
                && payUrl != null && !payUrl.isBlank()
                && returnUrl != null && !returnUrl.isBlank();
    }

    public boolean isPayoutSandboxConfigured() {
        if (!isConfigured() || adminPayoutReturnUrl == null || adminPayoutReturnUrl.isBlank()) return false;
        try {
            URI url = URI.create(payUrl);
            return "https".equals(url.getScheme()) && url.getHost() != null && SANDBOX_HOSTS.contains(url.getHost())
                    && (url.getPort() == -1 || url.getPort() == 443)
                    && url.getUserInfo() == null && url.getRawQuery() == null && url.getRawFragment() == null
                    && "/paymentv2/vpcpay.html".equals(url.getPath());
        } catch (IllegalArgumentException invalidUrl) {
            return false;
        }
    }
}
