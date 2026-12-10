package com.nhkhanh.notification;

import jakarta.mail.MessagingException;
import org.springframework.mail.MailSendException;

import java.util.ArrayDeque;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.regex.Pattern;

final class SmtpFailure {
    private static final Pattern REPLY = Pattern.compile("(?m)^\\h*([45]\\d{2})(?:[ -]+([45]\\.\\d{1,3}\\.\\d{1,3}))?\\b");

    private SmtpFailure() {}

    static String describe(Throwable failure) {
        var pending = new ArrayDeque<Throwable>();
        var seen = Collections.newSetFromMap(new IdentityHashMap<Throwable, Boolean>());
        pending.add(failure);
        String cause = failure.getClass().getSimpleName();
        String replyWithoutEnhancedCode = null;

        while (!pending.isEmpty()) {
            var error = pending.removeFirst();
            if (!seen.add(error)) continue;
            cause = error.getClass().getSimpleName();

            // Log only numeric SMTP codes. Exception messages can include recipient addresses.
            if (error instanceof MessagingException && error.getMessage() != null) {
                var reply = REPLY.matcher(error.getMessage());
                if (reply.find()) {
                    String detail = cause + ", smtpCode=" + reply.group(1);
                    if (reply.group(2) != null) return detail + ", enhancedStatus=" + reply.group(2);
                    replyWithoutEnhancedCode = detail;
                }
            }

            if (error.getCause() != null) pending.addLast(error.getCause());
            if (error instanceof MailSendException sendFailure) {
                Collections.addAll(pending, sendFailure.getMessageExceptions());
            }
        }

        return replyWithoutEnhancedCode == null ? cause : replyWithoutEnhancedCode;
    }
}
