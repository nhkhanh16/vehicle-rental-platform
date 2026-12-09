package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.dto.PromotionRequest;
import com.nhkhanh.backend.dto.PromotionResponse;
import com.nhkhanh.backend.service.PromotionService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/promotions")
@RequiredArgsConstructor
public class AdminPromotionController {
    private final PromotionService promotions;

    @GetMapping
    public List<PromotionResponse> list() {
        return promotions.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PromotionResponse create(@Valid @RequestBody PromotionRequest request) {
        return promotions.create(request);
    }

    @PatchMapping("/{id}/status")
    public PromotionResponse setActive(@PathVariable Long id, @Valid @RequestBody StatusRequest request) {
        return promotions.setActive(id, request.isActive());
    }

    public record StatusRequest(@NotNull Boolean isActive) {
    }
}
