package com.nhkhanh.backend.ai.tools;

import com.nhkhanh.backend.dto.CarModelResponse;
import com.nhkhanh.backend.dto.FeatureResponse;
import com.nhkhanh.backend.entity.BodyType;
import com.nhkhanh.backend.entity.FuelType;
import com.nhkhanh.backend.entity.TransmissionType;
import com.nhkhanh.backend.service.CarModelService;
import com.nhkhanh.backend.service.FeatureService;
import com.nhkhanh.backend.service.VehicleService;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;

@Component
@RequiredArgsConstructor
public class CatalogTools {

    private final CarModelService carModelService;
    private final FeatureService featureService;
    private final VehicleService vehicleService;

    public record CatalogOverview(
            List<String> activeCities,
            List<String> brands,
            List<String> bodyTypes,
            List<String> transmissions,
            List<String> fuelTypes
    ) {
    }

    @Tool(description = "Tra cứu danh mục các hãng xe và dòng xe hiện có trong hệ thống GoRide.")
    public List<CarModelResponse> listCarModels(
            @ToolParam(required = false, description = "Tên hãng xe muốn lọc (tùy chọn), ví dụ: Toyota, VinFast, Mazda") String brandName
    ) {
        List<CarModelResponse> all = carModelService.getAllCarModels();
        if (brandName == null || brandName.isBlank()) {
            return all;
        }
        String filter = brandName.trim().toLowerCase(Locale.ROOT);
        return all.stream()
                .filter(m -> m.getBrandName() != null && m.getBrandName().toLowerCase(Locale.ROOT).contains(filter))
                .toList();
    }

    @Tool(description = "Tra cứu danh sách các tiện nghi (features) của xe có trên hệ thống.")
    public List<FeatureResponse> listFeatures() {
        return featureService.getAllFeatures();
    }

    @Tool(description = "Tra cứu danh sách thành phố đang có xe hoạt động, các hãng xe, kiểu dáng xe, loại hộp số và loại nhiên liệu được hỗ trợ.")
    public CatalogOverview listSupportedAreasAndTypes() {
        List<String> cities = vehicleService.searchActiveVehicles(null, null, null, null, null, null, null, null)
                .stream()
                .map(v -> v.city())
                .filter(c -> c != null && !c.isBlank())
                .distinct()
                .sorted()
                .toList();
        List<String> brands = carModelService.getAllCarModels().stream()
                .map(CarModelResponse::getBrandName)
                .filter(b -> b != null && !b.isBlank())
                .distinct()
                .sorted()
                .toList();

        return new CatalogOverview(
                cities,
                brands,
                Arrays.stream(BodyType.values()).map(Enum::name).toList(),
                Arrays.stream(TransmissionType.values()).map(Enum::name).toList(),
                Arrays.stream(FuelType.values()).map(Enum::name).toList()
        );
    }
}
