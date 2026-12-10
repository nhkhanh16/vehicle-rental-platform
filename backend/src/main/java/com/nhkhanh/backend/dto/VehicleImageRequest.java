package com.nhkhanh.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.nhkhanh.backend.entity.ImageCategory;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VehicleImageRequest {

    @NotBlank(message = "Image URL must not be blank")
    @Size(max = 500, message = "Image URL cannot exceed 500 characters")
    private String imageUrl;

    @NotNull(message = "Image category is required")
    private ImageCategory imageCategory;

    private boolean isPrimary;

    @Min(value = 0, message = "Sort order must be non-negative")
    private Integer sortOrder;

    @JsonSetter("isPrimary")
    @JsonAlias("primary")
    public void setPrimary(boolean primary) {
        this.isPrimary = primary;
    }
}
