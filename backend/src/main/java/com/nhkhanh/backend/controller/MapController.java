package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.dto.AddressAutocompleteRequest;
import com.nhkhanh.backend.dto.AddressSuggestionResponse;
import com.nhkhanh.backend.dto.ReverseGeocodeRequest;
import com.nhkhanh.backend.dto.ReverseGeocodeResponse;
import com.nhkhanh.backend.service.GeoapifyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/maps")
@RequiredArgsConstructor
public class MapController {
    private final GeoapifyService geoapifyService;

    @PostMapping("/reverse-geocode")
    public ReverseGeocodeResponse reverseGeocode(@Valid @RequestBody ReverseGeocodeRequest request) {
        return new ReverseGeocodeResponse(geoapifyService.reverseGeocode(request.lat(), request.lng()));
    }

    @PostMapping("/autocomplete")
    public List<AddressSuggestionResponse> autocomplete(@Valid @RequestBody AddressAutocompleteRequest request) {
        return geoapifyService.autocomplete(request.text());
    }
}
