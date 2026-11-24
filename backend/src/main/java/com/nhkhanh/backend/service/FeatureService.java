package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.FeatureRequest;
import com.nhkhanh.backend.dto.FeatureResponse;
import com.nhkhanh.backend.entity.Feature;
import com.nhkhanh.backend.exception.DuplicateResourceException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.FeatureRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class FeatureService {

    private final FeatureRepository featureRepository;

    @Transactional(readOnly = true)
    public List<FeatureResponse> getAllFeatures() {
        return featureRepository.findAll().stream()
                .map(FeatureResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public FeatureResponse getFeatureById(Long id) {
        Feature feature = featureRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Feature not found with id: " + id));
        return FeatureResponse.fromEntity(feature);
    }

    @Transactional
    public FeatureResponse createFeature(FeatureRequest request) {
        if (featureRepository.existsByCode(request.getCode().trim().toUpperCase())) {
            throw new DuplicateResourceException("Feature code already exists: " + request.getCode());
        }

        Feature feature = Feature.builder()
                .code(request.getCode().trim().toUpperCase())
                .name(request.getName().trim())
                .icon(request.getIcon() != null ? request.getIcon().trim() : null)
                .build();

        Feature saved = featureRepository.save(feature);
        return FeatureResponse.fromEntity(saved);
    }

    @Transactional
    public FeatureResponse updateFeature(Long id, FeatureRequest request) {
        Feature feature = featureRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Feature not found with id: " + id));

        String newCode = request.getCode().trim().toUpperCase();
        if (featureRepository.existsByCodeAndIdNot(newCode, id)) {
            throw new DuplicateResourceException("Feature code already exists: " + request.getCode());
        }

        feature.setCode(newCode);
        feature.setName(request.getName().trim());
        feature.setIcon(request.getIcon() != null ? request.getIcon().trim() : null);

        Feature updated = featureRepository.save(feature);
        return FeatureResponse.fromEntity(updated);
    }

    @Transactional
    public void deleteFeature(Long id) {
        if (!featureRepository.existsById(id)) {
            throw new ResourceNotFoundException("Feature not found with id: " + id);
        }
        featureRepository.deleteById(id);
    }
}
