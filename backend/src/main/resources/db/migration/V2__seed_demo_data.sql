
-- =========================================================
-- 1. SEED ACCOUNTS
-- =========================================================
-- Demo accounts use phone + password login.
-- Password login is enabled only when demo_password_hash
-- has been configured.
--
-- Note:
-- - phone is stored in accounts.
-- - password_hash is stored in accounts.
-- - email is stored as users.contact_email.
-- - Google/Facebook identities are created through OAuth login.

INSERT INTO accounts (
    phone,
    password_hash,
    status
)
VALUES
    ('0900000001', NULLIF('${demo_password_hash}', ''), 'ACTIVE'),
    ('0900000002', NULLIF('${demo_password_hash}', ''), 'ACTIVE'),
    ('0900000003', NULLIF('${demo_password_hash}', ''), 'ACTIVE'),
    ('0900000004', NULLIF('${demo_password_hash}', ''), 'ACTIVE'),
    ('0900000005', NULLIF('${demo_password_hash}', ''), 'ACTIVE'),
    ('0900000006', NULLIF('${demo_password_hash}', ''), 'ACTIVE'),
    ('0900000007', NULLIF('${demo_password_hash}', ''), 'ACTIVE')
ON CONFLICT (phone) WHERE phone IS NOT NULL DO NOTHING;


-- =========================================================
-- 2. SEED ROLES AND USER PROFILES
-- =========================================================
-- Each account has one corresponding user profile.
-- Existing account records are reused through phone lookup.
-- 0900000007 starts without bookings or vehicles to demonstrate host enrollment.

INSERT INTO roles (name)
VALUES ('RENTER'), ('HOST'), ('STAFF'), ('ADMIN')
ON CONFLICT (name) DO NOTHING;

INSERT INTO users (
    account_id,
    role_id,
    full_name,
    contact_email,
    delivery_address
)
SELECT
    account.id,
    role.id,
    demo.full_name,
    demo.email,
    demo.delivery_address
FROM (
    VALUES
        ('0900000001', 'ADMIN', 'Quản trị GoRide', 'admin@goride.test', NULL),
        ('0900000002', 'STAFF', 'Nhân viên GoRide', 'staff@goride.test', NULL),
        ('0900000003', 'HOST', 'Chủ xe GoRide', 'thienchaukhai1@gmail.com', '135 Nam Kỳ Khởi Nghĩa, Quận 1, TP. Hồ Chí Minh'),
        ('0900000004', 'RENTER', 'Khách thuê GoRide', 'thienchaukhai3@gmail.com', '18 Nguyễn Trãi, Quận 1, TP. Hồ Chí Minh'),
        ('0900000005', 'HOST', 'Chủ xe Minh Anh', 'host2@goride.test', 'Điểm nhận xe demo, Hoàn Kiếm, Hà Nội'),
        ('0900000006', 'HOST', 'Chủ xe Hải Nam', 'host3@goride.test', 'Điểm nhận xe demo, Hải Châu, Đà Nẵng'),
        ('0900000007', 'RENTER', 'Khách thuê Linh Anh', NULL, NULL)
) AS demo (phone, role_name, full_name, email, delivery_address)
JOIN accounts account ON account.phone = demo.phone
JOIN roles role ON role.name = demo.role_name
ON CONFLICT (account_id) DO NOTHING;


-- =========================================================
-- 3. SEED CAR MODELS
-- =========================================================

INSERT INTO car_models (
    brand_name,
    model_name,
    body_type,
    seats,
    transmission,
    fuel_type
)
VALUES
    ('Toyota', 'Vios', 'SEDAN', 5, 'AUTO', 'GASOLINE'),
    ('Mazda', 'CX-5', 'SUV', 5, 'AUTO', 'GASOLINE'),
    ('Mitsubishi', 'Xpander', 'MPV', 7, 'AUTO', 'GASOLINE'),
    ('Honda', 'City', 'SEDAN', 5, 'AUTO', 'GASOLINE'),
    ('Kia', 'Seltos', 'SUV', 5, 'AUTO', 'GASOLINE'),
    ('Ford', 'Ranger', 'PICKUP', 5, 'AUTO', 'DIESEL'),
    ('Hyundai', 'Accent', 'SEDAN', 5, 'AUTO', 'GASOLINE'),
    ('VinFast', 'VF 8', 'SUV', 5, 'AUTO', 'ELECTRIC'),
    ('Suzuki', 'XL7', 'MPV', 7, 'AUTO', 'GASOLINE'),
    ('Toyota', 'Corolla Cross', 'SUV', 5, 'AUTO', 'HYBRID'),
    ('Hyundai', 'Santa Fe', 'SUV', 7, 'AUTO', 'DIESEL'),
    ('Honda', 'CR-V', 'SUV', 7, 'AUTO', 'GASOLINE'),
    ('VinFast', 'VF 5', 'SUV', 5, 'AUTO', 'ELECTRIC'),
    ('MINI', 'Cooper', 'HATCHBACK', 4, 'AUTO', 'GASOLINE')
ON CONFLICT (brand_name, model_name, transmission, fuel_type)
DO NOTHING;


-- =========================================================
-- 4. SEED FEATURES
-- =========================================================

INSERT INTO features (code, name)
VALUES
    ('BLUETOOTH', 'Bluetooth'),
    ('GPS', 'Định vị GPS'),
    ('REAR_CAMERA', 'Camera lùi'),
    ('DASH_CAM', 'Camera hành trình'),
    ('APPLE_CARPLAY', 'Apple CarPlay'),
    ('USB', 'Cổng USB')
ON CONFLICT (code) DO NOTHING;


-- =========================================================
-- 5. SEED VEHICLES
-- =========================================================
-- Seed vehicles share the pickup address and coordinates of their host.

WITH host_locations (phone, city, district, lat, lng) AS (
    VALUES
        ('0900000003', 'TP. Hồ Chí Minh', 'Quận 1', 10.7769, 106.7009),
        ('0900000005', 'Hà Nội', 'Hoàn Kiếm', 21.0285, 105.8542),
        ('0900000006', 'Đà Nẵng', 'Hải Châu', 16.0544, 108.2022)
)
INSERT INTO vehicles (
    host_id,
    model_id,
    license_plate,
    manufacture_year,
    color,
    description,
    lat,
    lng,
    address_text,
    district,
    city,
    current_odo,
    status,
    reviewed_by
)
SELECT
    host.id,
    model.id,
    demo.plate,
    demo.year,
    demo.color,
    demo.description,
    location.lat,
    location.lng,
    host.delivery_address,
    location.district,
    location.city,
    demo.odo,
    demo.status,
    CASE
        WHEN demo.status = 'ACTIVE' THEN admin.id
    END
FROM (
    VALUES
        ('GORIDE-DEMO-01', '0900000003', 'Toyota', 'Vios', 'GASOLINE', 2023, 'Trắng',
         'Xe demo để thử tìm kiếm và đặt xe.', 28000, 'ACTIVE'),
        ('GORIDE-DEMO-02', '0900000005', 'Mazda', 'CX-5', 'GASOLINE', 2024, 'Trắng',
         'SUV demo cho chuyến đi cuối tuần.', 18500, 'ACTIVE'),
        ('GORIDE-DEMO-03', '0900000006', 'Mitsubishi', 'Xpander', 'GASOLINE', 2024, 'Bạc',
         'Xe demo đang đợi duyệt.', 9000, 'PENDING'),
        ('GORIDE-DEMO-04', '0900000003', 'Honda', 'City', 'GASOLINE', 2024, 'Xanh dương',
         'Sedan nhỏ gọn cho chuyến đi trong thành phố.', 14500, 'ACTIVE'),
        ('GORIDE-DEMO-05', '0900000005', 'Kia', 'Seltos', 'GASOLINE', 2024, 'Trắng',
         'SUV 5 chỗ cho chuyến đi ngắn ngày.', 19200, 'ACTIVE'),
        ('GORIDE-DEMO-06', '0900000006', 'Ford', 'Ranger', 'DIESEL', 2024, 'Xanh đậm',
         'Xe bán tải có thùng chở hành lý.', 24600, 'ACTIVE'),
        ('GORIDE-DEMO-07', '0900000003', 'Hyundai', 'Accent', 'GASOLINE', 2024, 'Xám',
         'Sedan 5 chỗ, nhận xe tại địa điểm của chủ xe.', 11000, 'ACTIVE'),
        ('GORIDE-DEMO-08', '0900000005', 'VinFast', 'VF 8', 'ELECTRIC', 2024, 'Xanh lá',
         'SUV điện 5 chỗ, có giao xe tận nơi.', 12700, 'ACTIVE'),
        ('GORIDE-DEMO-09', '0900000006', 'Suzuki', 'XL7', 'GASOLINE', 2024, 'Cam',
         'Xe gia đình 7 chỗ đang chờ duyệt.', 8350, 'PENDING'),
        ('GORIDE-DEMO-10', '0900000003', 'Toyota', 'Corolla Cross', 'HYBRID', 2024, 'Xanh dương',
         'SUV hybrid 5 chỗ, có giao xe tận nơi.', 13800, 'ACTIVE'),
        ('GORIDE-DEMO-11', '0900000005', 'Hyundai', 'Santa Fe', 'DIESEL', 2024, 'Đen',
         'SUV 7 chỗ cho chuyến đi gia đình.', 18900, 'ACTIVE'),
        ('GORIDE-DEMO-12', '0900000006', 'Honda', 'CR-V', 'GASOLINE', 2024, 'Bạc',
         'SUV 7 chỗ, nhận xe tại địa điểm của chủ xe.', 15400, 'ACTIVE'),
        ('GORIDE-DEMO-13', '0900000005', 'VinFast', 'VF 5', 'ELECTRIC', 2024, 'Cam',
         'Xe điện nhỏ gọn, có giao xe tận nơi.', 8600, 'ACTIVE'),
        ('GORIDE-DEMO-14', '0900000005', 'MINI', 'Cooper', 'GASOLINE', 2024, 'Vàng',
         'Hatchback 4 chỗ cho chuyến đi ngắn ngày.', 10300, 'ACTIVE')
) AS demo (
    plate,
    host_phone,
    brand,
    model_name,
    fuel_type,
    year,
    color,
    description,
    odo,
    status
)
JOIN car_models model
    ON model.brand_name = demo.brand
    AND model.model_name = demo.model_name
    AND model.transmission = 'AUTO'
    AND model.fuel_type = demo.fuel_type
JOIN host_locations location ON location.phone = demo.host_phone
JOIN accounts host_account ON host_account.phone = location.phone
JOIN users host
    ON host.account_id = host_account.id
    AND EXISTS (
        SELECT 1
        FROM roles r
        WHERE r.id = host.role_id
          AND r.name = 'HOST'
    )
LEFT JOIN users admin
    ON admin.contact_email = 'admin@goride.test'
    AND EXISTS (
        SELECT 1
        FROM roles r
        WHERE r.id = admin.role_id
          AND r.name = 'ADMIN'
    )
ON CONFLICT (license_plate) DO NOTHING;

INSERT INTO vehicle_images (vehicle_id, image_url, image_category, is_primary, sort_order)
SELECT vehicle.id, '/api/v1/vehicles/images/' || LPAD(TO_HEX(seed.image_number), 32, '0') || '.jpg',
       'EXTERIOR', TRUE, 0
FROM (
    VALUES
        ('GORIDE-DEMO-01', 1), ('GORIDE-DEMO-02', 2), ('GORIDE-DEMO-03', 3),
        ('GORIDE-DEMO-04', 4), ('GORIDE-DEMO-05', 5), ('GORIDE-DEMO-06', 6),
        ('GORIDE-DEMO-07', 7), ('GORIDE-DEMO-08', 8), ('GORIDE-DEMO-09', 9),
        ('GORIDE-DEMO-10', 10), ('GORIDE-DEMO-11', 11), ('GORIDE-DEMO-12', 12),
        ('GORIDE-DEMO-13', 13), ('GORIDE-DEMO-14', 14)
) AS seed (plate, image_number)
JOIN vehicles vehicle ON vehicle.license_plate = seed.plate
WHERE NOT EXISTS (SELECT 1 FROM vehicle_images image WHERE image.vehicle_id = vehicle.id);

-- =========================================================
-- 6. SEED VEHICLE PRICING RULES
-- =========================================================

INSERT INTO vehicle_pricing_rules (
    vehicle_id,
    base_daily_price,
    weekend_surcharge_pct,
    extra_km_fee,
    delivery_fee_per_km,
    max_delivery_km,
    reservation_deposit_pct
)
SELECT
    vehicle.id,
    demo.price,
    demo.weekend_pct,
    4000,
    demo.fee_per_km,
    demo.max_km,
    demo.deposit_pct
FROM (
    VALUES
        ('GORIDE-DEMO-01', 700000,  0, 15000, 10, 30),
        ('GORIDE-DEMO-02', 1150000, 10, 15000, 10, 30),
        ('GORIDE-DEMO-03', 900000,  5, 15000, 10, 30),
        ('GORIDE-DEMO-04', 750000,  0,     0,  0, 30),
        ('GORIDE-DEMO-05', 980000, 10, 12000, 12, 25),
        ('GORIDE-DEMO-06', 1300000, 15, 18000, 20, 35),
        ('GORIDE-DEMO-07', 650000,  0,     0,  0, 30),
        ('GORIDE-DEMO-08', 1450000,  0, 16000, 15, 30),
        ('GORIDE-DEMO-09', 920000,  5, 12000, 10, 30),
        ('GORIDE-DEMO-10', 1100000, 5, 15000, 12, 30),
        ('GORIDE-DEMO-11', 1550000, 10, 18000, 15, 35),
        ('GORIDE-DEMO-12', 1350000, 5,     0,  0, 30),
        ('GORIDE-DEMO-13', 670000,  0, 12000,  8, 25),
        ('GORIDE-DEMO-14', 1250000, 5,     0,  0, 30)
) AS demo (plate, price, weekend_pct, fee_per_km, max_km, deposit_pct)
JOIN vehicles vehicle
    ON vehicle.license_plate = demo.plate
ON CONFLICT (vehicle_id) DO NOTHING;


-- =========================================================
-- 7. SEED VEHICLE FEATURES
-- =========================================================

INSERT INTO vehicle_features (vehicle_id, feature_id)
SELECT
    vehicle.id,
    feature.id
FROM (
    VALUES
        ('GORIDE-DEMO-01', 'BLUETOOTH'),
        ('GORIDE-DEMO-01', 'GPS'),
        ('GORIDE-DEMO-01', 'REAR_CAMERA'),
        ('GORIDE-DEMO-02', 'GPS'),
        ('GORIDE-DEMO-02', 'DASH_CAM'),
        ('GORIDE-DEMO-02', 'APPLE_CARPLAY'),
        ('GORIDE-DEMO-03', 'USB'),
        ('GORIDE-DEMO-04', 'BLUETOOTH'),
        ('GORIDE-DEMO-04', 'REAR_CAMERA'),
        ('GORIDE-DEMO-05', 'APPLE_CARPLAY'),
        ('GORIDE-DEMO-05', 'REAR_CAMERA'),
        ('GORIDE-DEMO-06', 'DASH_CAM'),
        ('GORIDE-DEMO-06', 'GPS'),
        ('GORIDE-DEMO-07', 'USB'),
        ('GORIDE-DEMO-07', 'REAR_CAMERA'),
        ('GORIDE-DEMO-08', 'GPS'),
        ('GORIDE-DEMO-08', 'REAR_CAMERA'),
        ('GORIDE-DEMO-09', 'BLUETOOTH'),
        ('GORIDE-DEMO-09', 'USB'),
        ('GORIDE-DEMO-10', 'REAR_CAMERA'),
        ('GORIDE-DEMO-10', 'APPLE_CARPLAY'),
        ('GORIDE-DEMO-11', 'DASH_CAM'),
        ('GORIDE-DEMO-11', 'GPS'),
        ('GORIDE-DEMO-12', 'REAR_CAMERA'),
        ('GORIDE-DEMO-12', 'BLUETOOTH'),
        ('GORIDE-DEMO-13', 'GPS'),
        ('GORIDE-DEMO-13', 'USB'),
        ('GORIDE-DEMO-14', 'BLUETOOTH'),
        ('GORIDE-DEMO-14', 'REAR_CAMERA')
) AS demo (plate, feature_code)
JOIN vehicles vehicle
    ON vehicle.license_plate = demo.plate
JOIN features feature
    ON feature.code = demo.feature_code
ON CONFLICT (vehicle_id, feature_id) DO NOTHING;


-- =========================================================
-- 8. SEED COMPLETED DEMO TRIPS
-- =========================================================
-- Completed fixtures do not reserve vehicle availability or publish notifications.

WITH demo (booking_code, plate, days_ago, odometer, rating, review) AS (
    VALUES
        ('GORIDE-DEMO-001', 'GORIDE-DEMO-01', 7, 12400, 5, 'Xe sạch, nhận và trả xe thuận tiện.'),
        ('GORIDE-DEMO-002', 'GORIDE-DEMO-05', 3, 7230, 4, 'Xe đúng mô tả, chủ xe hướng dẫn rõ ràng.'),
        ('GORIDE-DEMO-003', 'GORIDE-DEMO-08', 5, 12520, 5, 'Xe sạch, nhận và trả xe đúng giờ.'),
        ('GORIDE-DEMO-004', 'GORIDE-DEMO-07', 4, 8900, 5, 'Xe chạy tốt và bàn giao đúng hẹn.')
), booked AS (
    INSERT INTO bookings (
        booking_code, renter_id, vehicle_id, pickup_time, return_time, actual_return_time,
        rental_subtotal, weekend_surcharge, total_amount, online_hold_amount, direct_pay_amount,
        status, created_at, updated_at
    )
    SELECT demo.booking_code, renter.id, vehicle.id, trip.pickup_time,
           trip.pickup_time + INTERVAL '1 day', trip.pickup_time + INTERVAL '1 day',
           pricing.base_daily_price, quote.weekend_surcharge, quote.total_amount,
           deposit.amount, quote.total_amount - deposit.amount,
           'COMPLETED', trip.pickup_time - INTERVAL '2 days', trip.pickup_time + INTERVAL '1 day'
    FROM demo
    JOIN vehicles vehicle ON vehicle.license_plate = demo.plate
    JOIN vehicle_pricing_rules pricing ON pricing.vehicle_id = vehicle.id
    JOIN accounts account ON account.phone = '0900000004'
    JOIN users renter ON renter.account_id = account.id
    CROSS JOIN LATERAL (
        SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
               - demo.days_ago + TIME '09:00' AS pickup_time
    ) trip
    CROSS JOIN LATERAL (
        SELECT CASE WHEN EXTRACT(ISODOW FROM trip.pickup_time) IN (6, 7)
                    THEN ROUND(pricing.base_daily_price * pricing.weekend_surcharge_pct / 100, 2)
                    ELSE 0 END AS amount
    ) surcharge
    CROSS JOIN LATERAL (
        SELECT surcharge.amount AS weekend_surcharge, pricing.base_daily_price + surcharge.amount AS total_amount
    ) quote
    CROSS JOIN LATERAL (
        SELECT ROUND(quote.total_amount * pricing.reservation_deposit_pct / 100, 2) AS amount
    ) deposit
    ORDER BY demo.booking_code
    ON CONFLICT (booking_code) DO NOTHING
    RETURNING *
), payment_history AS (
    INSERT INTO payment_transactions (
        booking_id, user_id, tx_type, amount, gateway, gateway_tx_id, idempotency_key, status, created_at
    )
    SELECT b.id, payment.user_id, payment.tx_type, payment.amount, 'MOCK',
           payment.gateway_tx_id, payment.idempotency_key, 'COMPLETED', payment.created_at
    FROM booked b
    JOIN vehicles v ON v.id = b.vehicle_id
    CROSS JOIN LATERAL (VALUES
        (b.renter_id, 'RESERVATION_PAYMENT', b.online_hold_amount,
         'MOCK-' || b.booking_code, 'SEED-DEPOSIT-' || b.booking_code, b.created_at + INTERVAL '5 minutes'),
        (v.host_id, 'HOST_PAYOUT', b.online_hold_amount - ROUND(b.total_amount * 0.15, 2),
         'SEED-PAYOUT-' || b.booking_code, 'PAYOUT-BK' || b.id, b.actual_return_time + INTERVAL '3 hours')
    ) AS payment(user_id, tx_type, amount, gateway_tx_id, idempotency_key, created_at)
    WHERE payment.amount > 0
), signed_contracts AS (
    INSERT INTO rental_contracts (
        booking_id, contract_code, collateral_type, host_confirmed_at, renter_confirmed_at, status, created_at
    )
    SELECT b.id, 'HD-' || b.booking_code, 'NONE', b.pickup_time - INTERVAL '2 hours',
           b.pickup_time - INTERVAL '1 hour', 'SIGNED', b.pickup_time - INTERVAL '1 day'
    FROM booked b
), handover_history AS (
    INSERT INTO handover_records (
        booking_id, handover_type, odo_reading, fuel_level_pct, host_confirmed_at, renter_confirmed_at, created_at
    )
    SELECT b.id, step.kind, step.odometer, step.fuel, step.happened_at, step.happened_at, step.happened_at
    FROM booked b
    JOIN demo ON demo.booking_code = b.booking_code
    CROSS JOIN LATERAL (VALUES
        ('CHECK_IN', demo.odometer, 95, b.pickup_time),
        ('CHECK_OUT', demo.odometer + 180, 70, b.actual_return_time)
    ) AS step(kind, odometer, fuel, happened_at)
), published_reviews AS (
    INSERT INTO reviews (booking_id, reviewer_id, target_user_id, vehicle_id, rating, comment, is_published, created_at)
    SELECT b.id, b.renter_id, v.host_id, v.id, demo.rating, demo.review, TRUE, b.actual_return_time + INTERVAL '2 hours'
    FROM booked b
    JOIN demo ON demo.booking_code = b.booking_code
    JOIN vehicles v ON v.id = b.vehicle_id
)
INSERT INTO booking_status_logs (booking_id, from_status, to_status, changed_by, reason, created_at)
SELECT b.id, step.from_status, step.to_status, b.renter_id, step.reason, step.happened_at
FROM booked b
CROSS JOIN LATERAL (VALUES
    (NULL::varchar, 'PENDING_PAYMENT', 'Seed: tạo đơn mẫu', b.created_at),
    ('PENDING_PAYMENT', 'CONFIRMED', 'Seed: xác nhận cọc mô phỏng', b.created_at + INTERVAL '5 minutes'),
    ('CONFIRMED', 'IN_PROGRESS', 'Seed: xác nhận nhận xe', b.pickup_time),
    ('IN_PROGRESS', 'COMPLETED', 'Seed: xác nhận trả xe', b.actual_return_time)
) AS step(from_status, to_status, reason, happened_at)
ORDER BY b.id, step.happened_at;
