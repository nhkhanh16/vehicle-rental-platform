package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.RentalContract;

import java.time.LocalDateTime;

public record RentalContractResponse(
        Long id, Long bookingId, String contractCode, RentalContract.CollateralType collateralType,
        String collateralNote, RentalContract.Status status, LocalDateTime hostConfirmedAt,
        LocalDateTime renterConfirmedAt, LocalDateTime createdAt
) {
    public static RentalContractResponse fromEntity(RentalContract contract) {
        return new RentalContractResponse(contract.getId(), contract.getBooking().getId(), contract.getContractCode(),
                contract.getCollateralType(), contract.getCollateralNote(), contract.getStatus(),
                contract.getHostConfirmedAt(), contract.getRenterConfirmedAt(), contract.getCreatedAt());
    }
}
