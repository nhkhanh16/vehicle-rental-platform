package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.VehicleBlockRequest;
import com.nhkhanh.backend.dto.VehicleBlockResponse;
import com.nhkhanh.backend.entity.AvailabilityBlockReason;
import com.nhkhanh.backend.entity.Vehicle;
import com.nhkhanh.backend.entity.VehicleAvailabilityBlock;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.VehicleAvailabilityBlockRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
@RequiredArgsConstructor
public class VehicleScheduleService {
    private final VehicleRepository vehicles;
    private final VehicleAvailabilityBlockRepository blocks;
    private final BookingService bookings;

    @Transactional(readOnly = true)
    public List<VehicleBlockResponse> list(Long hostId, Long vehicleId) {
        ownedVehicle(hostId, vehicleId);
        return blocks.findActiveCalendar(vehicleId, BookingService.now()).stream()
                .map(VehicleBlockResponse::fromEntity).toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public VehicleBlockResponse create(Long hostId, Long vehicleId, VehicleBlockRequest request) {
        lockVehicle(vehicleId);
        Vehicle vehicle = ownedVehicle(hostId, vehicleId);
        if (!hostManaged(request.reason())) {
            throw new IllegalArgumentException("Hosts may only create manual or maintenance blocks");
        }

        LocalDateTime now = BookingService.now();
        LocalDateTime start = request.startTime().truncatedTo(ChronoUnit.MICROS);
        LocalDateTime end = request.endTime().truncatedTo(ChronoUnit.MICROS);
        if (!end.isAfter(start) || !end.isAfter(now)) {
            throw new IllegalArgumentException("Block end time must be after its start and in the future");
        }
        if (bookings.isBlocked(vehicleId, start, end, now)) {
            throw new BookingConflictException("This period overlaps an active reservation or schedule block");
        }

        var block = blocks.save(new VehicleAvailabilityBlock(vehicle, start, end, request.reason(), now));
        return VehicleBlockResponse.fromEntity(block);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void delete(Long hostId, Long vehicleId, Long blockId) {
        lockVehicle(vehicleId);
        ownedVehicle(hostId, vehicleId);
        VehicleAvailabilityBlock block = blocks.findByIdAndVehicleId(blockId, vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle schedule block not found with id: " + blockId));
        if (block.getBooking() != null || !hostManaged(block.getBlockReason())) {
            throw new BookingConflictException("A booking block cannot be removed from the host schedule");
        }
        blocks.delete(block);
    }

    private boolean hostManaged(AvailabilityBlockReason reason) {
        return reason == AvailabilityBlockReason.HOST_MANUAL || reason == AvailabilityBlockReason.MAINTENANCE;
    }

    private Vehicle ownedVehicle(Long hostId, Long vehicleId) {
        return vehicles.findByIdAndHostId(vehicleId, hostId).orElseThrow(() -> vehicleNotFound(vehicleId));
    }

    private void lockVehicle(Long vehicleId) {
        vehicles.lockForBooking(vehicleId).orElseThrow(() -> vehicleNotFound(vehicleId));
    }

    private ResourceNotFoundException vehicleNotFound(Long id) {
        return new ResourceNotFoundException("Vehicle not found with id: " + id);
    }
}
