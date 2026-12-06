package com.nhkhanh.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AddressAutocompleteRequest(
        @NotBlank @Size(max = 200) String text
) {
}
