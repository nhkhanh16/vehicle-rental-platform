package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.AddressSuggestionResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.List;
import java.util.Map;
import java.util.ArrayList;

@Service
public class GeoapifyService {
    private static final String API_BASE_URL = "https://api.geoapify.com/v1";

    private final String apiKey;
    private final RestClient restClient = RestClient.create();

    public GeoapifyService(@Value("${app.geoapify.api-key:}") String apiKey) {
        this.apiKey = apiKey;
    }

    public String reverseGeocode(double lat, double lng) {
        Map<String, Object> response = get("/geocode/reverse", Map.of(
                "lat", lat,
                "lon", lng,
                "format", "json",
                "lang", "vi"
        ));
        Object resultsValue = response.get("results");
        if (!(resultsValue instanceof List<?> results) || results.isEmpty()) return "";
        Object first = results.get(0);
        if (!(first instanceof Map<?, ?> result)) return "";
        Object address = result.get("formatted");
        return address instanceof String formatted ? formatted.strip() : "";
    }

    public List<AddressSuggestionResponse> autocomplete(String text) {
        Map<String, Object> response = get("/geocode/autocomplete", Map.of(
                "text", text.strip(),
                "filter", "countrycode:vn",
                "limit", 5,
                "format", "json",
                "lang", "vi"
        ));
        Object resultsValue = response.get("results");
        if (!(resultsValue instanceof List<?> results)) return List.of();

        List<AddressSuggestionResponse> suggestions = new ArrayList<>();
        for (Object value : results) {
            if (!(value instanceof Map<?, ?> result)
                    || !(result.get("formatted") instanceof String address)
                    || !(result.get("lat") instanceof Number lat)
                    || !(result.get("lon") instanceof Number lng)) {
                continue;
            }
            double latitude = lat.doubleValue();
            double longitude = lng.doubleValue();
            if (address.isBlank() || !Double.isFinite(latitude) || !Double.isFinite(longitude)
                    || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
                continue;
            }
            suggestions.add(new AddressSuggestionResponse(address, latitude, longitude));
        }
        return List.copyOf(suggestions);
    }

    public double drivingDistanceKm(double fromLat, double fromLng, double toLat, double toLng) {
        String waypoints = fromLat + "," + fromLng + "|" + toLat + "," + toLng;
        Map<String, Object> response = get("/routing", Map.of(
                "waypoints", waypoints,
                "mode", "drive",
                "format", "geojson"
        ));
        Object featuresValue = response.get("features");
        if (!(featuresValue instanceof List<?> features) || features.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Geoapify không tìm được tuyến đường.");
        }
        Object first = features.get(0);
        if (!(first instanceof Map<?, ?> feature) || !(feature.get("properties") instanceof Map<?, ?> properties)
                || !(properties.get("distance") instanceof Number distanceMeters)
                || !Double.isFinite(distanceMeters.doubleValue()) || distanceMeters.doubleValue() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Geoapify trả về khoảng cách tuyến đường không hợp lệ.");
        }
        return distanceMeters.doubleValue() / 1000.0;
    }

    private Map<String, Object> get(String endpoint, Map<String, ?> parameters) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "GEOAPIFY_API_KEY chưa được cấu hình.");
        }

        UriComponentsBuilder uriBuilder = UriComponentsBuilder.fromUriString(API_BASE_URL + endpoint);
        parameters.forEach((name, value) -> uriBuilder.queryParam(name, value));
        var uri = uriBuilder.queryParam("apiKey", apiKey).build().encode().toUri();
        try {
            Map<String, Object> response = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            if (response == null) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Geoapify trả về phản hồi rỗng.");
            }
            return response;
        } catch (RestClientException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Không thể kết nối Geoapify API.");
        }
    }
}
