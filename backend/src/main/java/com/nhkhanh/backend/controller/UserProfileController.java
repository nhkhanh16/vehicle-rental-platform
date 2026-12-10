package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.dto.HostEnrollmentRequest;
import com.nhkhanh.backend.dto.UserProfileRequest;
import com.nhkhanh.backend.dto.UserResponse;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.UserProfileService;
import com.nhkhanh.backend.service.VehicleImageStorage;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/users/me")
@RequiredArgsConstructor
public class UserProfileController {
    private final UserProfileService profiles;
    private final VehicleImageStorage images;

    @PostMapping("/host-enrollment")
    public UserResponse enrollHost(@AuthenticationPrincipal UserPrincipal principal,
                                   @Valid @RequestBody HostEnrollmentRequest request) {
        return profiles.enrollHost(principal.user().getId(), request);
    }

    @PutMapping(value = "/profile", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserResponse update(@AuthenticationPrincipal UserPrincipal principal,
                               @Valid @RequestPart UserProfileRequest profile,
                               @RequestPart(required = false) MultipartFile avatar) {
        return profiles.update(principal.user().getId(), profile, avatar);
    }

    @GetMapping("/avatar/{key}")
    public ResponseEntity<byte[]> avatar(@AuthenticationPrincipal UserPrincipal principal, @PathVariable String key) {
        if (!(VehicleImageStorage.AVATAR_URL_PREFIX + key).equals(principal.user().getAvatarUrl())) {
            throw new ResourceNotFoundException("Không tìm thấy ảnh đại diện.");
        }
        var image = images.loadAvatar(key);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(image.mediaType())
                .header("X-Content-Type-Options", "nosniff")
                .body(image.bytes());
    }
}
