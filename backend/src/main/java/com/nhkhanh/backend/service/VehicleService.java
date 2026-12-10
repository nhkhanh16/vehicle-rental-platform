package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.PublicVehicleResponse;
import com.nhkhanh.backend.dto.VehicleImageRequest;
import com.nhkhanh.backend.dto.VehiclePricingRequest;
import com.nhkhanh.backend.dto.VehicleRequest;
import com.nhkhanh.backend.dto.VehicleResponse;
import com.nhkhanh.backend.dto.VehicleReviewRequest;
import com.nhkhanh.backend.dto.VehicleStatusUpdateRequest;
import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.CarModel;
import com.nhkhanh.backend.entity.Feature;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.ImageCategory;
import com.nhkhanh.backend.entity.TransmissionType;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;
import com.nhkhanh.backend.entity.Vehicle;
import com.nhkhanh.backend.entity.VehicleImage;
import com.nhkhanh.backend.entity.VehiclePricingRule;
import com.nhkhanh.backend.entity.VehicleStatus;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.DuplicateResourceException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.CarModelRepository;
import com.nhkhanh.backend.repository.FeatureRepository;
import com.nhkhanh.backend.repository.UserRepository;
import com.nhkhanh.backend.repository.VehicleImageRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class VehicleService {

    private final VehicleRepository vehicleRepository;
    private final UserRepository users;
    private final CarModelRepository carModelRepository;
    private final FeatureRepository featureRepository;
    private final BookingService bookingService;
    private final VehicleImageRepository vehicleImages;
    private final VehicleImageStorage imageStorage;

    @Transactional(readOnly = true)
    public VehicleImageStorage.ImageContent loadImage(String key, User viewer) {
        VehicleImage image = vehicleImages.findFirstByImageUrl(VehicleImageStorage.URL_PREFIX + key)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle image not found"));
        Vehicle vehicle = image.getVehicle();
        boolean publicImage = vehicle.getStatus() == VehicleStatus.ACTIVE
                && (image.getImageCategory() == ImageCategory.EXTERIOR || image.getImageCategory() == ImageCategory.INTERIOR);
        boolean canReview = viewer != null && (vehicle.getHost().getId().equals(viewer.getId())
                || viewer.hasRole(UserRole.ADMIN) || viewer.hasRole(UserRole.STAFF));
        if (!publicImage && !canReview) throw new ResourceNotFoundException("Vehicle image not found");
        return imageStorage.load(key);
    }

    @Transactional(readOnly = true)
    public List<PublicVehicleResponse> searchActiveVehicles(
            String city,
            String district,
            String query,
            BodyType bodyType,
            TransmissionType transmission,
            FuelType fuelType,
            Integer minSeats,
            BigDecimal maxPrice
    ) {
        Specification<Vehicle> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("status"), VehicleStatus.ACTIVE));

            if (city != null && !city.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("city")), "%" + city.trim().toLowerCase(Locale.ROOT) + "%"));
            }
            if (district != null && !district.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("district")), "%" + district.trim().toLowerCase(Locale.ROOT) + "%"));
            }

            Join<Vehicle, CarModel> modelJoin = root.join("carModel");
            if (bodyType != null) {
                predicates.add(cb.equal(modelJoin.get("bodyType"), bodyType));
            }
            if (transmission != null) {
                predicates.add(cb.equal(modelJoin.get("transmission"), transmission));
            }
            if (fuelType != null) {
                predicates.add(cb.equal(modelJoin.get("fuelType"), fuelType));
            }
            if (minSeats != null && minSeats > 0) {
                predicates.add(cb.greaterThanOrEqualTo(modelJoin.get("seats"), minSeats));
            }
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(modelJoin.get("brandName")), pattern),
                        cb.like(cb.lower(modelJoin.get("modelName")), pattern),
                        cb.like(cb.lower(root.get("district")), pattern),
                        cb.like(cb.lower(root.get("city")), pattern)
                ));
            }
            if (maxPrice != null) {
                Join<Vehicle, VehiclePricingRule> pricingJoin = root.join("pricingRule");
                predicates.add(cb.lessThanOrEqualTo(pricingJoin.get("baseDailyPrice"), maxPrice));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return vehicleRepository.findAll(spec, Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream()
                .map(PublicVehicleResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public PublicVehicleResponse getVehicleDetail(Long id, User currentUser) {
        Vehicle vehicle = findVehicleOrThrow(id);
        boolean isPrivileged = currentUser != null && (
                vehicle.getHost().getId().equals(currentUser.getId())
                        || currentUser.hasRole(UserRole.ADMIN)
                        || currentUser.hasRole(UserRole.STAFF)
        );
        if (vehicle.getStatus() != VehicleStatus.ACTIVE && !isPrivileged) {
            throw new ResourceNotFoundException("Vehicle not found with id: " + id);
        }
        return PublicVehicleResponse.fromEntity(vehicle);
    }

    @Transactional(readOnly = true)
    public List<VehicleResponse> getHostVehicles(User host) {
        return vehicleRepository.findAllByHostIdOrderByCreatedAtDesc(host.getId())
                .stream()
                .map(VehicleResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public VehicleResponse getHostVehicle(Long id, User host) {
        Vehicle vehicle = vehicleRepository.findByIdAndHostId(id, host.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found with id: " + id));
        return VehicleResponse.fromEntity(vehicle);
    }

    @Transactional(readOnly = true)
    public VehicleResponse getVehicleForReview(Long id) {
        return VehicleResponse.fromEntity(findVehicleOrThrow(id));
    }

    @Transactional
    public VehicleResponse createVehicle(User requestedBy, VehicleRequest request, MultipartFile photo) {
        User host = users.findLockedById(requestedBy.getId())
                .filter(user -> user.hasRole(UserRole.HOST) && user.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> new AccessDeniedException("Only active hosts can add a vehicle"));
        String licensePlate = normalizePlate(request.getLicensePlate());
        if (vehicleRepository.existsByLicensePlateIgnoreCase(licensePlate)) {
            throw new DuplicateResourceException("License plate already exists: " + licensePlate);
        }

        CarModel carModel = findCarModelOrThrow(request.getModelId());
        Set<Feature> features = resolveFeatures(request.getFeatureIds());

        Vehicle vehicle = Vehicle.builder()
                .host(host)
                .status(VehicleStatus.PENDING)
                .build();

        applyVehicleDetails(vehicle, carModel, licensePlate, request, features);
        VehiclePricingRule pricingRule = new VehiclePricingRule();
        applyPricing(pricingRule, request.getPricing());
        vehicle.assignPricingRule(pricingRule);
        applyImages(vehicle, request.getImages(), photo);

        Vehicle saved = vehicleRepository.save(vehicle);
        return VehicleResponse.fromEntity(saved);
    }

    @Transactional
    public VehicleResponse updateVehicle(User host, Long id, VehicleRequest request, MultipartFile photo) {
        lockVehicle(id);
        Vehicle vehicle = findVehicleOrThrow(id);
        assertOwner(host, vehicle);

        String licensePlate = normalizePlate(request.getLicensePlate());
        if (vehicleRepository.existsByLicensePlateIgnoreCaseAndIdNot(licensePlate, id)) {
            throw new DuplicateResourceException("License plate already exists: " + licensePlate);
        }

        CarModel carModel = findCarModelOrThrow(request.getModelId());
        Set<Feature> features = resolveFeatures(request.getFeatureIds());

        applyVehicleDetails(vehicle, carModel, licensePlate, request, features);

        VehiclePricingRule pricingRule = vehicle.getPricingRule();
        if (pricingRule == null) {
            pricingRule = new VehiclePricingRule();
            vehicle.assignPricingRule(pricingRule);
        }
        applyPricing(pricingRule, request.getPricing());
        applyImages(vehicle, request.getImages(), photo);

        if (vehicle.getStatus() == VehicleStatus.REJECTED) {
            vehicle.setStatus(VehicleStatus.PENDING);
            vehicle.setRejectionReason(null);
            vehicle.setReviewedBy(null);
        }

        Vehicle updated = vehicleRepository.save(vehicle);
        return VehicleResponse.fromEntity(updated);
    }

    @Transactional
    public VehicleResponse updateHostVehicleStatus(User host, Long id, VehicleStatusUpdateRequest request) {
        lockVehicle(id);
        Vehicle vehicle = findVehicleOrThrow(id);
        assertOwner(host, vehicle);

        VehicleStatus targetStatus = request.getStatus();
        if (targetStatus != VehicleStatus.ACTIVE
                && targetStatus != VehicleStatus.MAINTENANCE
                && targetStatus != VehicleStatus.INACTIVE) {
            throw new IllegalArgumentException("Host can only set status to ACTIVE, MAINTENANCE, or INACTIVE");
        }
        if (vehicle.getStatus() == VehicleStatus.PENDING || vehicle.getStatus() == VehicleStatus.REJECTED) {
            throw new IllegalArgumentException("Vehicle must be approved by an administrator before changing availability status");
        }

        if (targetStatus != VehicleStatus.ACTIVE && targetStatus != vehicle.getStatus()) {
            requireNoUnfinishedReservations(id);
        }

        vehicle.setStatus(targetStatus);
        return VehicleResponse.fromEntity(vehicleRepository.save(vehicle));
    }

    @Transactional(readOnly = true)
    public List<VehicleResponse> listAllVehicles(VehicleStatus status) {
        Specification<Vehicle> spec = (root, cq, cb) ->
                status == null ? cb.conjunction() : cb.equal(root.get("status"), status);

        return vehicleRepository.findAll(spec, Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream()
                .map(VehicleResponse::fromEntity)
                .toList();
    }

    @Transactional
    public VehicleResponse reviewVehicle(User reviewer, Long id, VehicleReviewRequest request) {
        lockVehicle(id);
        Vehicle vehicle = findVehicleOrThrow(id);
        VehicleStatus targetStatus = request.getStatus();
        if (targetStatus != VehicleStatus.ACTIVE && targetStatus != VehicleStatus.REJECTED) {
            throw new IllegalArgumentException("Review status must be ACTIVE or REJECTED");
        }

        if (targetStatus == VehicleStatus.REJECTED) {
            if (request.getRejectionReason() == null || request.getRejectionReason().isBlank()) {
                throw new IllegalArgumentException("Rejection reason is required when rejecting a vehicle");
            }
            if (vehicle.getStatus() != VehicleStatus.REJECTED) requireNoUnfinishedReservations(id);
            vehicle.setRejectionReason(request.getRejectionReason().trim());
        } else {
            vehicle.setRejectionReason(null);
        }

        vehicle.setStatus(targetStatus);
        vehicle.setReviewedBy(reviewer);
        return VehicleResponse.fromEntity(vehicleRepository.save(vehicle));
    }

    private Vehicle findVehicleOrThrow(Long id) {
        return vehicleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found with id: " + id));
    }

    private void lockVehicle(Long id) {
        vehicleRepository.lockForBooking(id)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found with id: " + id));
    }

    private void requireNoUnfinishedReservations(Long id) {
        if (bookingService.hasUnfinishedReservations(id, BookingService.now())) {
            throw new BookingConflictException("The vehicle has unexpired holds or unfinished reservations");
        }
    }

    private CarModel findCarModelOrThrow(Long modelId) {
        return carModelRepository.findById(modelId)
                .orElseThrow(() -> new ResourceNotFoundException("Car model not found with id: " + modelId));
    }

    private void assertOwner(User host, Vehicle vehicle) {
        if (!vehicle.getHost().getId().equals(host.getId())) {
            throw new AccessDeniedException("You do not have permission to modify this vehicle");
        }
    }

    private String normalizePlate(String plate) {
        return plate.trim().toUpperCase(Locale.ROOT);
    }

    private Set<Feature> resolveFeatures(List<Long> featureIds) {
        if (featureIds == null || featureIds.isEmpty()) {
            return new LinkedHashSet<>();
        }
        Set<Long> uniqueIds = new LinkedHashSet<>(featureIds);
        List<Feature> found = featureRepository.findAllById(uniqueIds);
        if (found.size() != uniqueIds.size()) {
            throw new ResourceNotFoundException("One or more feature IDs were not found");
        }
        return new LinkedHashSet<>(found);
    }

    private void applyVehicleDetails(
            Vehicle vehicle,
            CarModel carModel,
            String licensePlate,
            VehicleRequest request,
            Set<Feature> features
    ) {
        vehicle.setCarModel(carModel);
        vehicle.setLicensePlate(licensePlate);
        vehicle.setManufactureYear(request.getManufactureYear());
        vehicle.setColor(request.getColor().trim());
        vehicle.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        vehicle.setLat(request.getLat());
        vehicle.setLng(request.getLng());
        vehicle.setAddressText(request.getAddressText().trim());
        vehicle.setDistrict(request.getDistrict().trim());
        vehicle.setCity(request.getCity().trim());
        vehicle.setCurrentOdo(request.getCurrentOdo() != null ? request.getCurrentOdo() : 0);
        vehicle.setFeatures(features);
    }

    private void applyPricing(VehiclePricingRule rule, VehiclePricingRequest pricing) {
        rule.setBaseDailyPrice(pricing.getBaseDailyPrice());
        rule.setWeekendSurchargePct(pricing.getWeekendSurchargePct() != null ? pricing.getWeekendSurchargePct() : BigDecimal.ZERO);
        rule.setDailyKmLimit(pricing.getDailyKmLimit() != null ? pricing.getDailyKmLimit() : 300);
        rule.setExtraKmFee(pricing.getExtraKmFee() != null ? pricing.getExtraKmFee() : BigDecimal.ZERO);
        rule.setOvertimeHourlyFee(pricing.getOvertimeHourlyFee() != null ? pricing.getOvertimeHourlyFee() : BigDecimal.ZERO);
        rule.setDeliveryFeePerKm(pricing.getDeliveryFeePerKm() != null ? pricing.getDeliveryFeePerKm() : BigDecimal.ZERO);
        rule.setMaxDeliveryKm(pricing.getMaxDeliveryKm() != null ? pricing.getMaxDeliveryKm() : 0);
        rule.setReservationDepositPct(pricing.getReservationDepositPct() != null ? pricing.getReservationDepositPct() : new BigDecimal("30.00"));
    }

    private void applyImages(Vehicle vehicle, List<VehicleImageRequest> imageRequests, MultipartFile photo) {
        Set<String> previousUploads = storedImageUrls(vehicle.getImages());
        List<VehicleImage> images = buildImages(imageRequests);
        Set<String> retainedUploads = storedImageUrls(images);
        if (!previousUploads.containsAll(retainedUploads)) {
            throw new IllegalArgumentException("Ảnh đã tải lên phải thuộc xe đang chỉnh sửa.");
        }
        if (photo != null) {
            images.forEach(image -> image.setPrimary(false));
            images.addFirst(VehicleImage.builder()
                    .imageUrl(imageStorage.store(photo))
                    .imageCategory(ImageCategory.EXTERIOR)
                    .isPrimary(true)
                    .sortOrder(0)
                    .build());
        }
        vehicle.replaceImages(images);
        previousUploads.removeAll(retainedUploads);
        previousUploads.forEach(imageStorage::deleteAfterCommit);
    }

    private Set<String> storedImageUrls(List<VehicleImage> images) {
        return images.stream()
                .map(VehicleImage::getImageUrl)
                .filter(url -> url.startsWith(VehicleImageStorage.URL_PREFIX))
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private List<VehicleImage> buildImages(List<VehicleImageRequest> imageRequests) {
        List<VehicleImage> images = new ArrayList<>();
        if (imageRequests == null) return images;
        for (int i = 0; i < imageRequests.size(); i++) {
            VehicleImageRequest req = imageRequests.get(i);
            images.add(VehicleImage.builder()
                    .imageUrl(req.getImageUrl().trim())
                    .imageCategory(req.getImageCategory())
                    .isPrimary(req.isPrimary())
                    .sortOrder(req.getSortOrder() != null ? req.getSortOrder() : i)
                    .build());
        }
        return images;
    }
}
