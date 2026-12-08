package com.nhkhanh.backend.ai.controller;

import com.nhkhanh.backend.ai.dto.AiChatRequest;
import com.nhkhanh.backend.ai.dto.AiChatResponse;
import com.nhkhanh.backend.ai.dto.AiConversationResponse;
import com.nhkhanh.backend.ai.service.AiChatService;
import com.nhkhanh.backend.ai.service.AiConversationService;
import com.nhkhanh.backend.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
@Tag(name = "AI Assistant", description = "Trợ lý AI hỗ trợ tìm kiếm xe, tư vấn thuê xe và hướng dẫn sử dụng GoRide")
public class AiChatController {

    private final AiConversationService conversationService;
    private final AiChatService chatService;

    @PostMapping("/conversations")
    @Operation(summary = "Tạo phiên hội thoại AI mới trong RAM (hết hạn sau 30 phút không hoạt động)")
    public ResponseEntity<AiConversationResponse> createConversation(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        Long userId = principal != null ? principal.user().getId() : null;
        return ResponseEntity.status(HttpStatus.CREATED).body(conversationService.createConversation(userId));
    }

    @PostMapping("/chat")
    @Operation(summary = "Gửi câu hỏi tới Trợ lý AI và nhận phản hồi")
    public ResponseEntity<AiChatResponse> chat(
            @Valid @RequestBody AiChatRequest request,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        Long userId = principal != null ? principal.user().getId() : null;
        String clientIp = httpRequest.getRemoteAddr();
        return ResponseEntity.ok(chatService.chat(request, userId, clientIp));
    }
}
