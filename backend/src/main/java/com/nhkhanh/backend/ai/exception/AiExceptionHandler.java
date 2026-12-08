package com.nhkhanh.backend.ai.exception;

import com.nhkhanh.backend.ai.dto.AiErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.LocalDateTime;

@Slf4j
@RestControllerAdvice
public class AiExceptionHandler {

    @ExceptionHandler(AiServiceUnavailableException.class)
    public ResponseEntity<AiErrorResponse> handleAiServiceUnavailable(
            AiServiceUnavailableException ex,
            HttpServletRequest request) {
        log.error(
                "AI request failed | errorCode={} | status={} | path={}",
                ex.getErrorCode(),
                ex.getStatus().value(),
                request.getRequestURI(),
                ex);

        AiErrorResponse response = new AiErrorResponse(
                LocalDateTime.now(),
                ex.getStatus().value(),
                ex.getStatus().getReasonPhrase(),
                ex.getErrorCode(),
                ex.getMessage(),
                ex.isRetryable(),
                request.getRequestURI());

        return ResponseEntity.status(ex.getStatus()).body(response);
    }
}