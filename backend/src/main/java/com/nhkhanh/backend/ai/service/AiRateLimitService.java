package com.nhkhanh.backend.ai.service;

import com.nhkhanh.backend.ai.config.AiFreeTierProperties;
import com.nhkhanh.backend.ai.exception.AiQuotaExceededException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Enforces Google Gemini Free Tier limits (RPM, TPM, RPD), per-client burst control,
 * and upstream 429 cooldowns without falling back to paid models.
 */
@Service
@RequiredArgsConstructor
public class AiRateLimitService {

    public static final String QUOTA_EXCEEDED_MESSAGE =
            "Trợ lý AI đang tạm thời đạt giới hạn sử dụng miễn phí. Vui lòng thử lại sau.";
    private static final ZoneId QUOTA_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final AiFreeTierProperties properties;
    private final Clock clock = Clock.system(QUOTA_ZONE);

    private final Deque<Instant> globalRequestTimestamps = new ArrayDeque<>();
    private final Deque<TokenEntry> globalTokenWindow = new ArrayDeque<>();
    private final Map<String, Deque<Instant>> perClientRequests = new ConcurrentHashMap<>();

    private LocalDate currentDay = LocalDate.now(QUOTA_ZONE);
    private int dailyRequestCount = 0;
    private volatile Instant upstreamCooldownUntil = Instant.EPOCH;

    public record QuotaSnapshot(int rpmUsed, long tpmUsed, int rpdUsed, boolean inCooldown) {
    }

    private record TokenEntry(Instant timestamp, long tokens) {
    }

    public synchronized void checkBeforeCall(String clientKey, int estimatedInputTokens) {
        Instant now = clock.instant();
        if (now.isBefore(upstreamCooldownUntil)) {
            throw new AiQuotaExceededException(QUOTA_EXCEEDED_MESSAGE);
        }

        rollDailyCounterIfNeeded(now);
        if (dailyRequestCount >= properties.getRpdLimit()) {
            throw new AiQuotaExceededException(QUOTA_EXCEEDED_MESSAGE);
        }

        Instant oneMinuteAgo = now.minusSeconds(60);
        pruneOldEntries(oneMinuteAgo);

        if (globalRequestTimestamps.size() >= properties.getRpmLimit()) {
            throw new AiQuotaExceededException(QUOTA_EXCEEDED_MESSAGE);
        }

        long currentTpm = currentTpmUnsafe();
        if (currentTpm + Math.max(1, estimatedInputTokens) > properties.getTpmLimit()) {
            throw new AiQuotaExceededException(QUOTA_EXCEEDED_MESSAGE);
        }

        Deque<Instant> clientQueue = perClientRequests.computeIfAbsent(clientKey, k -> new ArrayDeque<>());
        while (!clientQueue.isEmpty() && clientQueue.peekFirst().isBefore(oneMinuteAgo)) {
            clientQueue.removeFirst();
        }
        if (clientQueue.size() >= properties.getPerClientRpmLimit()) {
            throw new AiQuotaExceededException(QUOTA_EXCEEDED_MESSAGE);
        }

        globalRequestTimestamps.addLast(now);
        clientQueue.addLast(now);
        dailyRequestCount++;
    }

    public synchronized void recordUsage(long promptTokens, long completionTokens) {
        long total = Math.max(0L, promptTokens) + Math.max(0L, completionTokens);
        if (total <= 0) {
            return;
        }
        Instant now = clock.instant();
        pruneOldEntries(now.minusSeconds(60));
        globalTokenWindow.addLast(new TokenEntry(now, total));
    }

    public void activateUpstreamCooldown(Duration duration) {
        Instant target = clock.instant().plus(duration);
        if (target.isAfter(upstreamCooldownUntil)) {
            upstreamCooldownUntil = target;
        }
    }

    public synchronized QuotaSnapshot getSnapshot() {
        Instant now = clock.instant();
        rollDailyCounterIfNeeded(now);
        pruneOldEntries(now.minusSeconds(60));
        return new QuotaSnapshot(
                globalRequestTimestamps.size(),
                currentTpmUnsafe(),
                dailyRequestCount,
                now.isBefore(upstreamCooldownUntil)
        );
    }

    private void rollDailyCounterIfNeeded(Instant now) {
        LocalDate today = LocalDate.ofInstant(now, QUOTA_ZONE);
        if (!today.equals(currentDay)) {
            currentDay = today;
            dailyRequestCount = 0;
        }
    }

    private void pruneOldEntries(Instant cutoff) {
        while (!globalRequestTimestamps.isEmpty() && globalRequestTimestamps.peekFirst().isBefore(cutoff)) {
            globalRequestTimestamps.removeFirst();
        }
        while (!globalTokenWindow.isEmpty() && globalTokenWindow.peekFirst().timestamp().isBefore(cutoff)) {
            globalTokenWindow.removeFirst();
        }
        perClientRequests.entrySet().removeIf(entry -> {
            Deque<Instant> queue = entry.getValue();
            while (!queue.isEmpty() && queue.peekFirst().isBefore(cutoff)) {
                queue.removeFirst();
            }
            return queue.isEmpty();
        });
    }

    private long currentTpmUnsafe() {
        long sum = 0L;
        for (TokenEntry entry : globalTokenWindow) {
            sum += entry.tokens();
        }
        return sum;
    }
}
