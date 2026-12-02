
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
    ('0900000004', NULLIF('${demo_password_hash}', ''), 'ACTIVE')
ON CONFLICT (phone) WHERE phone IS NOT NULL DO NOTHING;


-- =========================================================
-- 2. SEED USER PROFILES
-- =========================================================
-- Each account has one corresponding user profile.
-- Existing account records are reused through phone lookup.

INSERT INTO users (
    account_id,
    full_name,
    contact_email
)
SELECT
    account.id,
    demo.full_name,
    demo.email
FROM (
    VALUES
        ('0900000001', 'Quản trị GoRide', 'admin@goride.test'),
        ('0900000002', 'Nhân viên GoRide', 'staff@goride.test'),
        ('0900000003', 'Chủ xe GoRide', 'host@goride.test'),
        ('0900000004', 'Khách thuê GoRide', 'renter@goride.test')
) AS demo (phone, full_name, email)
JOIN accounts account ON account.phone = demo.phone
ON CONFLICT (account_id) DO NOTHING;


-- =========================================================
-- 3. SEED ROLES
-- =========================================================

INSERT INTO roles (name)
VALUES
    ('RENTER'),
    ('HOST'),
    ('STAFF'),
    ('ADMIN')
ON CONFLICT (name) DO NOTHING;


-- =========================================================
-- 4. ASSIGN ROLES TO USERS
-- =========================================================
-- Admin  : ADMIN
-- Staff  : STAFF
-- Host   : RENTER + HOST
-- Renter : RENTER

INSERT INTO user_roles (user_id, role_id)
SELECT
    user_profile.id,
    role.id
FROM (
    VALUES
        ('0900000001', 'ADMIN'),
        ('0900000002', 'STAFF'),
        ('0900000003', 'RENTER'),
        ('0900000003', 'HOST'),
        ('0900000004', 'RENTER')
) AS demo (phone, role_name)
JOIN accounts account ON account.phone = demo.phone
JOIN users user_profile ON user_profile.account_id = account.id
JOIN roles role ON role.name = demo.role_name
ON CONFLICT (user_id, role_id) DO NOTHING;


-- =========================================================
-- 5. SEED CAR MODELS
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
    ('Mitsubishi', 'Xpander', 'MPV', 7, 'AUTO', 'GASOLINE')
ON CONFLICT (brand_name, model_name, transmission, fuel_type)
DO NOTHING;


-- =========================================================
-- 6. SEED FEATURES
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
-- 7. SEED VEHICLES
-- =========================================================
-- host_id and reviewed_by still reference users.id.
-- Role checking is now performed through user_roles.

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
    demo.lat,
    demo.lng,
    demo.address,
    demo.district,
    demo.city,
    demo.odo,
    demo.status,
    CASE
        WHEN demo.status = 'ACTIVE' THEN admin.id
    END
FROM (
    VALUES
        (
            'GORIDE-DEMO-01',
            'Toyota',
            'Vios',
            2023,
            'Trắng',
            'Xe demo để thử tìm kiếm và đặt xe.',
            10.7769,
            106.7009,
            'Điểm nhận xe demo, Quận 1',
            'Quận 1',
            'TP. Hồ Chí Minh',
            28000,
            'ACTIVE'
        ),
        (
            'GORIDE-DEMO-02',
            'Mazda',
            'CX-5',
            2024,
            'Đỏ',
            'SUV demo cho chuyến đi cuối tuần.',
            21.0285,
            105.8542,
            'Điểm nhận xe demo, Hoàn Kiếm',
            'Hoàn Kiếm',
            'Hà Nội',
            18500,
            'ACTIVE'
        ),
        (
            'GORIDE-DEMO-03',
            'Mitsubishi',
            'Xpander',
            2024,
            'Bạc',
            'Xe demo đang đợi duyệt.',
            16.0544,
            108.2022,
            'Điểm nhận xe demo, Hải Châu',
            'Hải Châu',
            'Đà Nẵng',
            9000,
            'PENDING'
        )
) AS demo (
    plate,
    brand,
    model_name,
    year,
    color,
    description,
    lat,
    lng,
    address,
    district,
    city,
    odo,
    status
)
JOIN car_models model
    ON model.brand_name = demo.brand
    AND model.model_name = demo.model_name
    AND model.transmission = 'AUTO'
    AND model.fuel_type = 'GASOLINE'
JOIN users host
    ON host.contact_email = 'host@goride.test'
    AND EXISTS (
        SELECT 1
        FROM user_roles ur
        JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = host.id
          AND r.name = 'HOST'
    )
LEFT JOIN users admin
    ON admin.contact_email = 'admin@goride.test'
    AND EXISTS (
        SELECT 1
        FROM user_roles ur
        JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = admin.id
          AND r.name = 'ADMIN'
    )
ON CONFLICT (license_plate) DO NOTHING;


-- =========================================================
-- 8. SEED VEHICLE PRICING RULES
-- =========================================================

INSERT INTO vehicle_pricing_rules (
    vehicle_id,
    base_daily_price,
    extra_km_fee,
    delivery_fee_per_km,
    max_delivery_km
)
SELECT
    vehicle.id,
    demo.price,
    4000,
    15000,
    10
FROM (
    VALUES
        ('GORIDE-DEMO-01', 700000),
        ('GORIDE-DEMO-02', 1150000),
        ('GORIDE-DEMO-03', 900000)
) AS demo (plate, price)
JOIN vehicles vehicle
    ON vehicle.license_plate = demo.plate
ON CONFLICT (vehicle_id) DO NOTHING;


-- =========================================================
-- 9. SEED VEHICLE FEATURES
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
        ('GORIDE-DEMO-03', 'USB')
) AS demo (plate, feature_code)
JOIN vehicles vehicle
    ON vehicle.license_plate = demo.plate
JOIN features feature
    ON feature.code = demo.feature_code
ON CONFLICT (vehicle_id, feature_id) DO NOTHING;


-- =========================================================
-- 10. SEED DEMO BOOKING
-- =========================================================
-- renter_id still references users.id.
-- RENTER role is checked through user_roles.

INSERT INTO bookings (
    booking_code,
    renter_id,
    vehicle_id,
    pickup_time,
    return_time,
    rental_subtotal,
    platform_fee,
    total_amount,
    online_hold_amount,
    direct_pay_amount,
    status
)
SELECT
    'GORIDE-DEMO-001',
    renter.id,
    vehicle.id,
    CURRENT_DATE + INTERVAL '7 days 9 hours',
    CURRENT_DATE + INTERVAL '8 days 9 hours',
    pricing.base_daily_price,
    ROUND(pricing.base_daily_price * 0.05, 2),
    quote.total,
    hold.amount,
    quote.total - hold.amount,
    'PENDING_PAYMENT'
FROM vehicles vehicle
JOIN vehicle_pricing_rules pricing
    ON pricing.vehicle_id = vehicle.id
JOIN users renter
    ON renter.contact_email = 'renter@goride.test'
    AND EXISTS (
        SELECT 1
        FROM user_roles ur
        JOIN roles r ON r.id = ur.role_id
        WHERE ur.user_id = renter.id
          AND r.name = 'RENTER'
    )
CROSS JOIN LATERAL (
    SELECT
        pricing.base_daily_price
        + ROUND(pricing.base_daily_price * 0.05, 2) AS total
) quote
CROSS JOIN LATERAL (
    SELECT
        ROUND(
            quote.total * pricing.reservation_deposit_pct / 100,
            2
        ) AS amount
) hold
WHERE vehicle.license_plate = 'GORIDE-DEMO-01'
ON CONFLICT (booking_code) DO NOTHING;
