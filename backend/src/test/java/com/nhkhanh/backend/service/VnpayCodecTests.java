package com.nhkhanh.backend.service;

import com.nhkhanh.backend.config.VnpayProperties;
import org.junit.jupiter.api.Test;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class VnpayCodecTests {
    private static final String SECRET = "TESTSECRETKEY1234567890";

    @Test
    void buildsSignedUrlAndVerifiesRoundTrip() {
        Map<String, String> params = new LinkedHashMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", "4G4WWG69");
        params.put("vnp_Amount", "50000000");
        params.put("vnp_TxnRef", "BK12T1700000000000");
        params.put("vnp_OrderInfo", "Thanh toan coc don BK-12");

        String url = VnpayCodec.buildPaymentUrl("https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html", params, SECRET);
        Map<String, String> parsed = parseQuery(URI.create(url).getRawQuery());

        assertThat(parsed).containsKey("vnp_SecureHash");
        assertThat(VnpayCodec.verifySignature(parsed, SECRET)).isTrue();

        parsed.put("vnp_Amount", "100");
        assertThat(VnpayCodec.verifySignature(parsed, SECRET)).isFalse();
    }

    @Test
    void rejectsMissingOrWrongSecret() {
        Map<String, String> params = Map.of(
                "vnp_TmnCode", "4G4WWG69",
                "vnp_Amount", "50000000",
                "vnp_SecureHash", "deadbeef"
        );
        assertThat(VnpayCodec.verifySignature(params, SECRET)).isFalse();
        assertThat(VnpayCodec.verifySignature(Map.of("vnp_TmnCode", "4G4WWG69"), SECRET)).isFalse();
    }

    @Test
    void demoPayoutRequiresSandboxPaymentUrl() {
        var properties = new VnpayProperties();
        properties.setTmnCode("TEST");
        properties.setHashSecret(SECRET);
        assertThat(properties.isPayoutSandboxConfigured()).isTrue();

        properties.setPayUrl("https://sandbox.vnpayment.vn/paymentv2/vpcpay.html");
        assertThat(properties.isPayoutSandboxConfigured()).isTrue();

        properties.setPayUrl("https://pay.vnpay.vn/vpcpay.html");
        assertThat(properties.isConfigured()).isTrue();
        assertThat(properties.isPayoutSandboxConfigured()).isFalse();
    }

    private Map<String, String> parseQuery(String rawQuery) {
        Map<String, String> map = new LinkedHashMap<>();
        for (String pair : rawQuery.split("&")) {
            int idx = pair.indexOf('=');
            String k = URLDecoder.decode(pair.substring(0, idx), StandardCharsets.UTF_8);
            String v = URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8);
            map.put(k, v);
        }
        return map;
    }
}
