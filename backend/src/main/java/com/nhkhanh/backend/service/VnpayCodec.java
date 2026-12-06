package com.nhkhanh.backend.service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;

/**
 * VNPay 2.1.0 canonical query builder and HMAC-SHA512 signature verifier.
 */
public final class VnpayCodec {
    private static final String HMAC_SHA512 = "HmacSHA512";

    private VnpayCodec() {
    }

    public static String buildPaymentUrl(String payUrl, Map<String, String> params, String hashSecret) {
        TreeMap<String, String> sorted = filterAndSort(params);
        StringBuilder hashData = new StringBuilder();
        StringBuilder query = new StringBuilder();
        for (Map.Entry<String, String> entry : sorted.entrySet()) {
            if (!hashData.isEmpty()) {
                hashData.append('&');
                query.append('&');
            }
            String encodedValue = urlEncodeAscii(entry.getValue());
            hashData.append(entry.getKey()).append('=').append(encodedValue);
            query.append(urlEncodeAscii(entry.getKey())).append('=').append(encodedValue);
        }
        String secureHash = hmacSha512(hashSecret, hashData.toString());
        return payUrl + "?" + query + "&vnp_SecureHash=" + secureHash;
    }

    public static boolean verifySignature(Map<String, String> params, String hashSecret) {
        if (params == null || hashSecret == null || hashSecret.isBlank()) {
            return false;
        }
        String receivedHash = params.get("vnp_SecureHash");
        if (receivedHash == null || receivedHash.isBlank()) {
            return false;
        }
        TreeMap<String, String> sorted = new TreeMap<>();
        for (Map.Entry<String, String> entry : params.entrySet()) {
            String key = entry.getKey();
            String value = entry.getValue();
            if ("vnp_SecureHash".equals(key) || "vnp_SecureHashType".equals(key)) {
                continue;
            }
            if (value != null && !value.isEmpty()) {
                sorted.put(key, value);
            }
        }
        StringBuilder hashData = new StringBuilder();
        for (Map.Entry<String, String> entry : sorted.entrySet()) {
            if (!hashData.isEmpty()) {
                hashData.append('&');
            }
            hashData.append(entry.getKey()).append('=').append(urlEncodeAscii(entry.getValue()));
        }
        String expectedHash = hmacSha512(hashSecret, hashData.toString());
        return MessageDigest.isEqual(
                expectedHash.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8),
                receivedHash.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8)
        );
    }

    public static String hmacSha512(String key, String data) {
        try {
            Mac hmac = Mac.getInstance(HMAC_SHA512);
            hmac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), HMAC_SHA512));
            byte[] bytes = hmac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                hex.append(String.format("%02x", b & 0xff));
            }
            return hex.toString();
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Cannot compute VNPay HMAC-SHA512", exception);
        }
    }

    private static TreeMap<String, String> filterAndSort(Map<String, String> params) {
        TreeMap<String, String> sorted = new TreeMap<>();
        for (Map.Entry<String, String> entry : params.entrySet()) {
            if (entry.getValue() != null && !entry.getValue().isEmpty()) {
                sorted.put(entry.getKey(), entry.getValue());
            }
        }
        return sorted;
    }

    private static String urlEncodeAscii(String value) {
        return URLEncoder.encode(value, StandardCharsets.US_ASCII);
    }
}
