package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.ImageCategory;
import com.nhkhanh.backend.entity.VehicleImage;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VehicleImageResponse {
    private Long id;
    private String imageUrl;
    private ImageCategory imageCategory;
    private boolean isPrimary;
    private Integer sortOrder;

    public static VehicleImageResponse fromEntity(VehicleImage image) {
        return VehicleImageResponse.builder()
                .id(image.getId())
                .imageUrl(image.getImageUrl())
                .imageCategory(image.getImageCategory())
                .isPrimary(image.isPrimary())
                .sortOrder(image.getSortOrder())
                .build();
    }
}
