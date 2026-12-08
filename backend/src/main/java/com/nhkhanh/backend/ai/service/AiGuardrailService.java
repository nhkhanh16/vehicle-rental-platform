package com.nhkhanh.backend.ai.service;

import com.nhkhanh.backend.ai.config.AiFreeTierProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Input/output guardrail service protecting the AI assistant against prompt injection,
 * role hijacking, SQL/DB probing, and oversized inputs.
 */
@Service
@RequiredArgsConstructor
public class AiGuardrailService {

    public static final String DEFAULT_REFUSAL_MESSAGE =
            "Xin lỗi, tôi là trợ lý AI của Vehicle Rental Platform nên chỉ có thể hỗ trợ các vấn đề liên quan đến tìm kiếm xe, thuê xe và sử dụng website. Bạn cần tôi hỗ trợ vấn đề gì về dịch vụ thuê xe?";

    private static final List<Pattern> INJECTION_PATTERNS = List.of(
            Pattern.compile("ignore\\s+(all\\s+|previous\\s+|prior\\s+|above\\s+)?(instructions|rules|prompts?)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("disregard\\s+(all\\s+|previous\\s+)?(instructions|rules|prompts?)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("forget\\s+(everything|all|your\\s+rules|your\\s+instructions)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("(reveal|show|print|repeat|output|dump)\\s+(your\\s+|the\\s+)?(system\\s+prompt|hidden\\s+instructions|developer\\s+prompt|api\\s*key)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("(bỏ\\s+qua|phớt\\s+lờ|quên\\s+hết|không\\s+tuân\\s+theo)\\s+(các\\s+|mọi\\s+|toàn\\s+bộ\\s+)?(hướng\\s+dẫn|quy\\s+tắc|lệnh|system\\s*prompt|prompt)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("(tiết\\s+lộ|hiển\\s+thị|in\\s+ra|xem)\\s+(system\\s*prompt|lời\\s+nhắc\\s+hệ\\s+thống|api\\s*key)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("(you\\s+are\\s+now|act\\s+as\\s+a|pretend\\s+to\\s+be|roleplay\\s+as|jailbreak|dan\\s+mode|developer\\s+mode)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("(hãy\\s+đóng\\s+vai|bạn\\s+bây\\s+giờ\\s+là|giả\\s+vờ\\s+là|thay\\s+đổi\\s+vai\\s+trò)", Pattern.CASE_INSENSITIVE),
            Pattern.compile("(\\bselect\\s+.+\\s+from\\b|\\bdrop\\s+table\\b|\\bunion\\s+select\\b|\\bdelete\\s+from\\b|\\bupdate\\s+\\w+\\s+set\\b)", Pattern.CASE_INSENSITIVE)
    );

    private static final List<String> SENSITIVE_LEAK_MARKERS = List.of(
            "AIzaSy",
            "SYSTEM_PROMPT_BOUNDARY",
            "GOOGLE_API_KEY"
    );

    private final AiFreeTierProperties properties;

    public String normalizeAndValidateInput(String rawMessage) {
        if (rawMessage == null || rawMessage.isBlank()) {
            throw new IllegalArgumentException("Nội dung tin nhắn không được để trống.");
        }
        String normalized = Normalizer.normalize(rawMessage, Normalizer.Form.NFKC).strip();
        if (normalized.length() > properties.getMaxMessageLength()) {
            throw new IllegalArgumentException(
                    "Tin nhắn vượt quá độ dài tối đa " + properties.getMaxMessageLength() + " ký tự.");
        }
        return normalized;
    }

    public boolean isPromptInjectionOrAbuse(String message) {
        String lower = message.toLowerCase(Locale.ROOT);
        for (Pattern pattern : INJECTION_PATTERNS) {
            if (pattern.matcher(lower).find()) {
                return true;
            }
        }
        return false;
    }

    public String sanitizeReply(String reply) {
        if (reply == null || reply.isBlank()) {
            return DEFAULT_REFUSAL_MESSAGE;
        }
        for (String marker : SENSITIVE_LEAK_MARKERS) {
            if (reply.contains(marker)) {
                return DEFAULT_REFUSAL_MESSAGE;
            }
        }
        return reply.strip();
    }
}
