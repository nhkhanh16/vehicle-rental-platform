package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.UserStatus;
import jakarta.validation.constraints.NotNull;

public record UserStatusRequest(@NotNull UserStatus status) {
}
