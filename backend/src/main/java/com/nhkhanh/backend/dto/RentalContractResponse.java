package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.RentalContract;
import com.nhkhanh.backend.entity.UserRole;

import java.time.LocalDateTime;

public record RentalContractResponse(
        Long id, Long bookingId, String contractCode, RentalContract.CollateralType collateralType,
        String collateralNote, RentalContract.Status status, LocalDateTime hostConfirmedAt,
        LocalDateTime renterConfirmedAt, LocalDateTime createdAt, String counterpartPhone
) {
    public static RentalContractResponse fromEntity(RentalContract contract, UserRole participantRole) {
        var booking = contract.getBooking();
        String counterpartPhone = null;
        if (contract.canSharePhoneNumbers()) {
            counterpartPhone = switch (participantRole) {
                case HOST -> booking.getRenter().getPhone();
                case RENTER -> booking.getVehicle().getHost().getPhone();
                default -> null;
            };
        }
        return new RentalContractResponse(contract.getId(), booking.getId(), contract.getContractCode(),
                contract.getCollateralType(), contract.getCollateralNote(), contract.getStatus(),
                contract.getHostConfirmedAt(), contract.getRenterConfirmedAt(), contract.getCreatedAt(), counterpartPhone);
    }
}
