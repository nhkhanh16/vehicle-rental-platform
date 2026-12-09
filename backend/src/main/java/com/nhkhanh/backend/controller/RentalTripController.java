package com.nhkhanh.backend.controller;

import com.nhkhanh.backend.config.OpenApiConfig;
import com.nhkhanh.backend.dto.HandoverRequest;
import com.nhkhanh.backend.dto.HandoverResponse;
import com.nhkhanh.backend.dto.RentalContractRequest;
import com.nhkhanh.backend.dto.RentalContractResponse;
import com.nhkhanh.backend.security.UserPrincipal;
import com.nhkhanh.backend.service.RentalTripService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/bookings/{bookingId}")
@RequiredArgsConstructor
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
@Tag(name = "Rental Trips", description = "Hợp đồng và xác nhận giao nhận của chủ xe và khách thuê")
public class RentalTripController {
    private final RentalTripService trips;

    @GetMapping("/contract")
    public ResponseEntity<RentalContractResponse> getContract(@PathVariable Long bookingId,
                                                              @AuthenticationPrincipal UserPrincipal principal) {
        return trips.getContract(bookingId, principal.user()).map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping(value = "/contract/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> downloadContract(
            @PathVariable Long bookingId, @AuthenticationPrincipal UserPrincipal principal) {
        byte[] pdf = trips.exportContract(bookingId, principal.user());
        String disposition = ContentDisposition.attachment().filename("hop-dong-" + bookingId + ".pdf").build().toString();
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .cacheControl(CacheControl.noStore())
                .body(pdf);
    }

    @PostMapping("/contract")
    public RentalContractResponse createContract(@PathVariable Long bookingId, @AuthenticationPrincipal UserPrincipal principal,
                                                  @Valid @RequestBody RentalContractRequest request) {
        return trips.createContract(bookingId, principal.user(), request);
    }

    @PostMapping("/contract/sign")
    public RentalContractResponse signContract(@PathVariable Long bookingId, @AuthenticationPrincipal UserPrincipal principal) {
        return trips.signContract(bookingId, principal.user());
    }

    @GetMapping("/handovers")
    public List<HandoverResponse> listHandovers(@PathVariable Long bookingId, @AuthenticationPrincipal UserPrincipal principal) {
        return trips.listHandovers(bookingId, principal.user());
    }

    @PostMapping("/handovers")
    @ResponseStatus(HttpStatus.CREATED)
    public HandoverResponse createHandover(@PathVariable Long bookingId, @AuthenticationPrincipal UserPrincipal principal,
                                            @Valid @RequestBody HandoverRequest request) {
        return trips.createHandover(bookingId, principal.user(), request);
    }

    @PostMapping("/handovers/{recordId}/confirm")
    public HandoverResponse confirmHandover(@PathVariable Long bookingId, @PathVariable Long recordId,
                                             @AuthenticationPrincipal UserPrincipal principal) {
        return trips.confirmHandover(bookingId, recordId, principal.user());
    }
}
