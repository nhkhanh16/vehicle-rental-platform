package com.nhkhanh.backend.service;

import com.nhkhanh.backend.repository.VehicleImageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.support.ResourcePatternResolver;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
@RequiredArgsConstructor
class BundledVehicleImages implements ApplicationRunner {
    private final ResourcePatternResolver resources;
    private final VehicleImageRepository images;
    private final VehicleImageStorage storage;

    @Override
    public void run(ApplicationArguments args) throws IOException {
        for (var image : resources.getResources("classpath:/seed/vehicles/*.jpg")) {
            String key = image.getFilename();
            if (images.existsByImageUrl(VehicleImageStorage.URL_PREFIX + key)) {
                storage.restoreBundledImage(key, image);
            }
        }
    }
}
