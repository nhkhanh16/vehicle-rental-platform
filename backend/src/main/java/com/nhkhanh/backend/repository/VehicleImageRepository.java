package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.VehicleImage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface VehicleImageRepository extends JpaRepository<VehicleImage, Long> {
    Optional<VehicleImage> findFirstByImageUrl(String imageUrl);

    boolean existsByImageUrl(String imageUrl);
}
