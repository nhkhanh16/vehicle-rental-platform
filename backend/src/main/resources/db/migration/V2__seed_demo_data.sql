-- Enable password login for the demo accounts only when a local password is configured.
INSERT INTO users (email, full_name, role, password_hash)
VALUES
    ('admin@goride.test', 'Quản trị GoRide', 'ADMIN', NULLIF('${demo_password_hash}', '')),
    ('staff@goride.test', 'Nhân viên GoRide', 'STAFF', NULLIF('${demo_password_hash}', '')),
    ('host@goride.test', 'Chủ xe GoRide', 'HOST', NULLIF('${demo_password_hash}', '')),
    ('renter@goride.test', 'Khách thuê GoRide', 'RENTER', NULLIF('${demo_password_hash}', ''))
ON CONFLICT (email) DO NOTHING;

INSERT INTO car_models (brand_name, model_name, body_type, seats, transmission, fuel_type)
VALUES
    ('Toyota', 'Vios', 'SEDAN', 5, 'AUTO', 'GASOLINE'),
    ('Mazda', 'CX-5', 'SUV', 5, 'AUTO', 'GASOLINE'),
    ('Mitsubishi', 'Xpander', 'MPV', 7, 'AUTO', 'GASOLINE')
ON CONFLICT (brand_name, model_name, transmission, fuel_type) DO NOTHING;

INSERT INTO features (code, name)
VALUES
    ('BLUETOOTH', 'Bluetooth'),
    ('GPS', 'Định vị GPS'),
    ('REAR_CAMERA', 'Camera lùi'),
    ('DASH_CAM', 'Camera hành trình'),
    ('APPLE_CARPLAY', 'Apple CarPlay'),
    ('USB', 'Cổng USB')
ON CONFLICT (code) DO NOTHING;

INSERT INTO vehicles (
    host_id, model_id, license_plate, manufacture_year, color, description,
    lat, lng, address_text, district, city, current_odo, status, reviewed_by
)
SELECT host.id, model.id, demo.plate, demo.year, demo.color, demo.description,
       demo.lat, demo.lng, demo.address, demo.district, demo.city, demo.odo, demo.status,
       CASE WHEN demo.status = 'ACTIVE' THEN admin.id END
FROM (VALUES
    ('GORIDE-DEMO-01', 'Toyota', 'Vios', 2023, 'Trắng', 'Xe demo để thử tìm kiếm và đặt xe.',
     10.7769, 106.7009, 'Điểm nhận xe demo, Quận 1', 'Quận 1', 'TP. Hồ Chí Minh', 28000, 'ACTIVE'),
    ('GORIDE-DEMO-02', 'Mazda', 'CX-5', 2024, 'Đỏ', 'SUV demo cho chuyến đi cuối tuần.',
     21.0285, 105.8542, 'Điểm nhận xe demo, Hoàn Kiếm', 'Hoàn Kiếm', 'Hà Nội', 18500, 'ACTIVE'),
    ('GORIDE-DEMO-03', 'Mitsubishi', 'Xpander', 2024, 'Bạc', 'Xe demo đang đợi duyệt.',
     16.0544, 108.2022, 'Điểm nhận xe demo, Hải Châu', 'Hải Châu', 'Đà Nẵng', 9000, 'PENDING')
) AS demo (plate, brand, model_name, year, color, description, lat, lng, address, district, city, odo, status)
JOIN car_models model ON model.brand_name = demo.brand AND model.model_name = demo.model_name
    AND model.transmission = 'AUTO' AND model.fuel_type = 'GASOLINE'
JOIN users host ON host.email = 'host@goride.test' AND host.role = 'HOST'
LEFT JOIN users admin ON admin.email = 'admin@goride.test' AND admin.role = 'ADMIN'
ON CONFLICT (license_plate) DO NOTHING;

INSERT INTO vehicle_pricing_rules (vehicle_id, base_daily_price, extra_km_fee, delivery_fee_per_km, max_delivery_km)
SELECT vehicle.id, demo.price, 4000, 15000, 10
FROM (VALUES
    ('GORIDE-DEMO-01', 700000),
    ('GORIDE-DEMO-02', 1150000),
    ('GORIDE-DEMO-03', 900000)
) AS demo (plate, price)
JOIN vehicles vehicle ON vehicle.license_plate = demo.plate
ON CONFLICT (vehicle_id) DO NOTHING;

INSERT INTO vehicle_features (vehicle_id, feature_id)
SELECT vehicle.id, feature.id
FROM (VALUES
    ('GORIDE-DEMO-01', 'BLUETOOTH'),
    ('GORIDE-DEMO-01', 'GPS'),
    ('GORIDE-DEMO-01', 'REAR_CAMERA'),
    ('GORIDE-DEMO-02', 'GPS'),
    ('GORIDE-DEMO-02', 'DASH_CAM'),
    ('GORIDE-DEMO-02', 'APPLE_CARPLAY'),
    ('GORIDE-DEMO-03', 'USB')
) AS demo (plate, feature_code)
JOIN vehicles vehicle ON vehicle.license_plate = demo.plate
JOIN features feature ON feature.code = demo.feature_code
ON CONFLICT (vehicle_id, feature_id) DO NOTHING;

INSERT INTO bookings (
    booking_code, renter_id, vehicle_id, pickup_time, return_time, rental_subtotal,
    platform_fee, total_amount, online_hold_amount, direct_pay_amount, status
)
SELECT 'GORIDE-DEMO-001', renter.id, vehicle.id,
       CURRENT_DATE + INTERVAL '7 days 9 hours', CURRENT_DATE + INTERVAL '8 days 9 hours',
       pricing.base_daily_price, ROUND(pricing.base_daily_price * 0.05, 2),
       quote.total, hold.amount, quote.total - hold.amount, 'PENDING_PAYMENT'
FROM vehicles vehicle
JOIN vehicle_pricing_rules pricing ON pricing.vehicle_id = vehicle.id
JOIN users renter ON renter.email = 'renter@goride.test' AND renter.role = 'RENTER'
CROSS JOIN LATERAL (SELECT pricing.base_daily_price + ROUND(pricing.base_daily_price * 0.05, 2) AS total) quote
CROSS JOIN LATERAL (SELECT ROUND(quote.total * pricing.reservation_deposit_pct / 100, 2) AS amount) hold
WHERE vehicle.license_plate = 'GORIDE-DEMO-01'
ON CONFLICT (booking_code) DO NOTHING;

