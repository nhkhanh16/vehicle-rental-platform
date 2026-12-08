package com.nhkhanh.backend.ai.service;

import com.google.genai.errors.ApiException;
import com.nhkhanh.backend.ai.config.AiFreeTierProperties;
import com.nhkhanh.backend.ai.dto.AiChatRequest;
import com.nhkhanh.backend.ai.dto.AiChatResponse;
import com.nhkhanh.backend.ai.exception.AiQuotaExceededException;
import com.nhkhanh.backend.ai.exception.AiServiceUnavailableException;
import com.nhkhanh.backend.ai.service.AiConversationService.ConversationSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.metadata.Usage;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.net.ConnectException;
import java.net.NoRouteToHostException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.concurrent.TimeoutException;

/**
 * Executes guarded AI chat requests, tracks usage, retries transient rate
 * limits
 * once at most, and maps provider failures to stable application error codes.
 *
 * Provider exception details are written to server logs only. They are never
 * returned to the browser.
 */
@Slf4j
@Service
public class AiChatService {

    private static final long RATE_LIMIT_RETRY_DELAY_MS = 1_200L;

    private final ChatClient aiChatClient;
    private final AiConversationService conversationService;
    private final AiGuardrailService guardrailService;
    private final AiRateLimitService rateLimitService;
    private final AiFreeTierProperties properties;
    private final String googleApiKey;

    public AiChatService(
            ChatClient aiChatClient,
            AiConversationService conversationService,
            AiGuardrailService guardrailService,
            AiRateLimitService rateLimitService,
            AiFreeTierProperties properties,
            @Value("${spring.ai.google.genai.api-key:}") String googleApiKey) {
        this.aiChatClient = aiChatClient;
        this.conversationService = conversationService;
        this.guardrailService = guardrailService;
        this.rateLimitService = rateLimitService;
        this.properties = properties;
        this.googleApiKey = googleApiKey;
    }

    public AiChatResponse chat(AiChatRequest request, Long callerUserId, String clientIp) {
        ConversationSession session = conversationService.requireActiveSession(
                request.conversationId(), callerUserId);

        String userMessage = guardrailService.normalizeAndValidateInput(request.message());

        if (guardrailService.isPromptInjectionOrAbuse(userMessage)) {
            LocalDateTime expiresAt = conversationService.touchSession(session, true);
            return new AiChatResponse(
                    session.getConversationId(),
                    AiGuardrailService.DEFAULT_REFUSAL_MESSAGE,
                    expiresAt,
                    true);
        }

        if (!StringUtils.hasText(googleApiKey)) {
            throw new AiServiceUnavailableException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI_API_KEY_MISSING",
                    "Trợ lý AI hiện chưa được cấu hình API Key.",
                    false,
                    null);
        }

        String clientKey = callerUserId != null
                ? "user:" + callerUserId
                : "ip:" + (clientIp != null ? clientIp : "unknown");

        int estimatedInputTokens = Math.max(100, (userMessage.length() / 3) + 600);

        try {
            rateLimitService.checkBeforeCall(clientKey, estimatedInputTokens);
        } catch (AiQuotaExceededException ex) {
            throw new AiServiceUnavailableException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "AI_LOCAL_RATE_LIMIT_EXCEEDED",
                    ex.getMessage(),
                    true,
                    ex);
        }

        ChatResponse response = callWithBoundedRetry(
                session.getConversationId(), userMessage);

        if (response == null
                || response.getResult() == null
                || response.getResult().getOutput() == null) {
            throw new AiServiceUnavailableException(
                    HttpStatus.BAD_GATEWAY,
                    "AI_EMPTY_RESPONSE",
                    "Dịch vụ AI không trả về nội dung phản hồi hợp lệ.",
                    true,
                    null);
        }

        recordTokenUsage(response);

        String rawText = response.getResult().getOutput().getText();
        String safeReply = guardrailService.sanitizeReply(rawText);

        if (!StringUtils.hasText(safeReply)) {
            throw new AiServiceUnavailableException(
                    HttpStatus.BAD_GATEWAY,
                    "AI_EMPTY_RESPONSE",
                    "Dịch vụ AI không tạo được nội dung phản hồi.",
                    true,
                    null);
        }

        boolean refused = AiGuardrailService.DEFAULT_REFUSAL_MESSAGE.equals(safeReply);
        LocalDateTime expiresAt = conversationService.touchSession(session, true);

        return new AiChatResponse(
                session.getConversationId(), safeReply, expiresAt, refused);
    }

    private ChatResponse callWithBoundedRetry(String conversationId, String userMessage) {
        int maxRetries = Math.max(0, Math.min(1, properties.getMaxRateLimitRetries()));
        int attempt = 0;

        while (true) {
            try {
                return aiChatClient.prompt()
                        .user(userMessage)
                        .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, conversationId))
                        .call()
                        .chatResponse();

            } catch (RuntimeException ex) {
                ApiException apiException = findCause(ex, ApiException.class);

                if (apiException != null) {
                    int providerCode = apiException.code();
                    String providerStatus = normalize(apiException.status());
                    String providerMessage = normalize(apiException.message());

                    if (providerCode == 429
                            || providerStatus.contains("RESOURCE_EXHAUSTED")
                            || providerStatus.contains("TOO_MANY_REQUESTS")) {

                        if (isHardQuota(providerMessage)) {
                            activateUpstreamCooldown();
                            throw providerFailure(
                                    HttpStatus.TOO_MANY_REQUESTS,
                                    "AI_QUOTA_EXCEEDED",
                                    AiRateLimitService.QUOTA_EXCEEDED_MESSAGE,
                                    true,
                                    ex);
                        }

                        if (attempt < maxRetries) {
                            attempt++;
                            sleepBeforeRetry();
                            continue;
                        }

                        activateUpstreamCooldown();
                        throw providerFailure(
                                HttpStatus.TOO_MANY_REQUESTS,
                                "AI_RATE_LIMITED",
                                "Gemini đang giới hạn số lượng yêu cầu. Vui lòng thử lại sau.",
                                true,
                                ex);
                    }

                    if (providerCode == 401 || providerCode == 403) {
                        throw providerFailure(
                                HttpStatus.SERVICE_UNAVAILABLE,
                                "AI_AUTHENTICATION_FAILED",
                                "Gemini từ chối xác thực. Vui lòng kiểm tra API Key và quyền truy cập.",
                                false,
                                ex);
                    }

                    if (providerCode == 400) {
                        throw providerFailure(
                                HttpStatus.BAD_GATEWAY,
                                "AI_INVALID_UPSTREAM_REQUEST",
                                "Yêu cầu gửi đến Gemini không hợp lệ.",
                                false,
                                ex);
                    }

                    if (providerCode == 404) {
                        throw providerFailure(
                                HttpStatus.BAD_GATEWAY,
                                "AI_MODEL_NOT_FOUND",
                                "Không tìm thấy model Gemini được cấu hình.",
                                false,
                                ex);
                    }

                    if (providerCode == 408 || isTimeout(ex)) {
                        throw providerFailure(
                                HttpStatus.GATEWAY_TIMEOUT,
                                "AI_REQUEST_TIMEOUT",
                                "Gemini phản hồi quá thời gian cho phép.",
                                true,
                                ex);
                    }

                    if (providerCode >= 500) {

                        Throwable root = rootCause(ex);

                        log.error(
                                """
                                        ========== GEMINI UPSTREAM ERROR ==========
                                        Provider HTTP Code : {}
                                        Provider Status    : {}
                                        Provider Message   : {}
                                        Exception Type     : {}
                                        Root Cause Type    : {}
                                        Root Cause Message : {}
                                        ===========================================
                                        """,
                                providerCode,
                                apiException.status(),
                                apiException.message(),
                                ex.getClass().getName(),
                                root.getClass().getName(),
                                root.getMessage(),
                                ex);

                        throw providerFailure(
                                HttpStatus.BAD_GATEWAY,
                                "AI_UPSTREAM_ERROR",
                                "Máy chủ Gemini đang gặp sự cố. Vui lòng thử lại sau.",
                                true,
                                ex);
                    }
                }

                if (isTimeout(ex)) {
                    throw providerFailure(
                            HttpStatus.GATEWAY_TIMEOUT,
                            "AI_REQUEST_TIMEOUT",
                            "Gemini phản hồi quá thời gian cho phép.",
                            true,
                            ex);
                }

                if (isConnectionError(ex)) {
                    throw providerFailure(
                            HttpStatus.BAD_GATEWAY,
                            "AI_CONNECTION_FAILED",
                            "Không thể kết nối đến dịch vụ Gemini.",
                            true,
                            ex);
                }

                log.error(
                        "AI provider call failed with an unclassified exception. "
                                + "exceptionType={}, rootCauseType={}",
                        ex.getClass().getName(),
                        rootCause(ex).getClass().getName(),
                        ex);

                throw providerFailure(
                        HttpStatus.BAD_GATEWAY,
                        "AI_UPSTREAM_UNKNOWN_ERROR",
                        "Không thể xử lý yêu cầu AI lúc này. Vui lòng thử lại sau.",
                        true,
                        ex);
            }
        }
    }

    private void activateUpstreamCooldown() {
        long cooldownSeconds = Math.max(1, properties.getUpstreamCooldownSeconds());
        rateLimitService.activateUpstreamCooldown(Duration.ofSeconds(cooldownSeconds));
    }

    private void sleepBeforeRetry() {
        try {
            Thread.sleep(RATE_LIMIT_RETRY_DELAY_MS);
        } catch (InterruptedException interruptedException) {
            Thread.currentThread().interrupt();
            throw providerFailure(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI_REQUEST_INTERRUPTED",
                    "Yêu cầu AI đã bị gián đoạn. Vui lòng thử lại.",
                    true,
                    interruptedException);
        }
    }

    private static boolean isHardQuota(String providerMessage) {
        return providerMessage.contains("per_day")
                || providerMessage.contains("per day")
                || providerMessage.contains("daily limit")
                || providerMessage.contains("requests per day")
                || providerMessage.contains("daily quota");
    }

    private static AiServiceUnavailableException providerFailure(
            HttpStatus status,
            String errorCode,
            String publicMessage,
            boolean retryable,
            Throwable cause) {
        return new AiServiceUnavailableException(
                status, errorCode, publicMessage, retryable, cause);
    }

    private void recordTokenUsage(ChatResponse response) {
        if (response == null
                || response.getMetadata() == null
                || response.getMetadata().getUsage() == null) {
            return;
        }

        Usage usage = response.getMetadata().getUsage();
        long promptTokens = usage.getPromptTokens() != null
                ? usage.getPromptTokens()
                : 0L;
        long completionTokens = usage.getCompletionTokens() != null
                ? usage.getCompletionTokens()
                : 0L;

        rateLimitService.recordUsage(promptTokens, completionTokens);
    }

    private static <T extends Throwable> T findCause(Throwable exception, Class<T> targetType) {
        Throwable current = exception;
        while (current != null) {
            if (targetType.isInstance(current)) {
                return targetType.cast(current);
            }
            if (current.getCause() == current) {
                break;
            }
            current = current.getCause();
        }
        return null;
    }

    private static Throwable rootCause(Throwable exception) {
        Throwable current = exception;
        while (current.getCause() != null && current.getCause() != current) {
            current = current.getCause();
        }
        return current;
    }

    private static boolean isTimeout(Throwable exception) {
        return findCause(exception, SocketTimeoutException.class) != null
                || findCause(exception, HttpTimeoutException.class) != null
                || findCause(exception, TimeoutException.class) != null
                || hasTimeoutMessage(exception);
    }

    private static boolean hasTimeoutMessage(Throwable exception) {
        Throwable current = exception;
        while (current != null) {
            String message = current.getMessage();
            if (message != null) {
                String normalized = message.toLowerCase(Locale.ROOT);
                if (normalized.contains("timeout")
                        || normalized.contains("timed out")
                        || normalized.contains("deadline exceeded")) {
                    return true;
                }
            }
            if (current.getCause() == current) {
                break;
            }
            current = current.getCause();
        }
        return false;
    }

    private static boolean isConnectionError(Throwable exception) {
        return findCause(exception, ConnectException.class) != null
                || findCause(exception, UnknownHostException.class) != null
                || findCause(exception, NoRouteToHostException.class) != null;
    }

    private static String normalize(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT);
    }
}
