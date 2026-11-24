package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.Feature;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FeatureResponse {

    private Long id;
    private String code;
    private String name;
    private String icon;

    public static FeatureResponse fromEntity(Feature feature) {
        if (feature == null) {
            return null;
        }
        return FeatureResponse.builder()
                .id(feature.getId())
                .code(feature.getCode())
                .name(feature.getName())
                .icon(feature.getIcon())
                .build();
    }
}
