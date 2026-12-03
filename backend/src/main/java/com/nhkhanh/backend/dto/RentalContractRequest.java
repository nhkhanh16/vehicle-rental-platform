package com.nhkhanh.backend.dto;

import com.nhkhanh.backend.entity.RentalContract;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RentalContractRequest(
        @NotNull RentalContract.CollateralType collateralType,
        @Size(max = 500) String collateralNote
) {
}
