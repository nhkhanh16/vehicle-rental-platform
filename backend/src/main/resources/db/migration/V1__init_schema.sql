-- Cụm 1: Danh mục xe và tiện nghi
CREATE TABLE car_models (
                            id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                            brand_name VARCHAR(80) NOT NULL,
                            model_name VARCHAR(80) NOT NULL,
                            body_type VARCHAR(30) NOT NULL CHECK (body_type IN ('SEDAN', 'SUV', 'MPV', 'HATCHBACK', 'PICKUP')),
                            seats INT NOT NULL CHECK (seats BETWEEN 2 AND 16),
                            transmission VARCHAR(20) NOT NULL CHECK (transmission IN ('AUTO', 'MANUAL')),
                            fuel_type VARCHAR(20) NOT NULL CHECK (fuel_type IN ('GASOLINE', 'DIESEL', 'ELECTRIC', 'HYBRID')),
                            UNIQUE (brand_name, model_name, transmission, fuel_type)
);

CREATE TABLE features (
                          id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                          code VARCHAR(50) NOT NULL UNIQUE,
                          name VARCHAR(100) NOT NULL,
                          icon VARCHAR(100)
);

-- Cụm 2: Tài khoản và hồ sơ xác minh KYC
CREATE TABLE accounts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    phone VARCHAR(10),
    password_hash VARCHAR(255),

    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'SUSPENDED', 'BANNED')),

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX uq_accounts_phone
ON accounts(phone)
WHERE phone IS NOT NULL;

CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    account_id BIGINT NOT NULL UNIQUE
        REFERENCES accounts(id) ON DELETE CASCADE,

    full_name VARCHAR(120) NOT NULL,
    contact_email VARCHAR(150),
    avatar_url VARCHAR(500),

    reputation_score INT NOT NULL DEFAULT 100
        CHECK (reputation_score >= 0),

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE user_auth_providers (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    account_id BIGINT NOT NULL
        REFERENCES accounts(id) ON DELETE CASCADE,

    provider VARCHAR(30) NOT NULL,
    provider_user_id VARCHAR(255) NOT NULL,

    email VARCHAR(150),

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_provider_user
        UNIQUE (provider, provider_user_id),

    CONSTRAINT uq_account_provider
        UNIQUE (account_id, provider)
);

CREATE TABLE roles (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(30) NOT NULL UNIQUE
);

INSERT INTO roles (name) VALUES
    ('RENTER'),
    ('HOST'),
    ('STAFF'),
    ('ADMIN');

CREATE TABLE user_roles (
    user_id BIGINT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    role_id BIGINT NOT NULL
        REFERENCES roles(id),

    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE user_documents (
                                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                                doc_type VARCHAR(30) NOT NULL CHECK (doc_type IN ('CITIZEN_ID', 'DRIVER_LICENSE')),
                                doc_number VARCHAR(50) NOT NULL,
                                front_image_url VARCHAR(500) NOT NULL,
                                back_image_url VARCHAR(500) NOT NULL,
                                expiry_date DATE,
                                verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'APPROVED', 'REJECTED')),
                                reviewed_by BIGINT REFERENCES users(id),
                                reviewed_at TIMESTAMP,
                                rejection_reason VARCHAR(500),
                                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Cụm 3: Đội xe, hình ảnh, tiện nghi xe và bảng giá
CREATE TABLE vehicles (
                          id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                          host_id BIGINT NOT NULL REFERENCES users(id),
                          model_id BIGINT NOT NULL REFERENCES car_models(id),
                          license_plate VARCHAR(20) NOT NULL UNIQUE,
                          manufacture_year INT NOT NULL,
                          color VARCHAR(40) NOT NULL,
                          description TEXT,
                          lat DOUBLE PRECISION NOT NULL,
                          lng DOUBLE PRECISION NOT NULL,
                          address_text VARCHAR(300) NOT NULL,
                          district VARCHAR(100) NOT NULL,
                          city VARCHAR(100) NOT NULL,
                          current_odo INT NOT NULL DEFAULT 0 CHECK (current_odo >= 0),
                          status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'MAINTENANCE', 'REJECTED', 'INACTIVE')),
                          reviewed_by BIGINT REFERENCES users(id),
                          rejection_reason VARCHAR(500),
                          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE vehicle_images (
                                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                vehicle_id BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
                                image_url VARCHAR(500) NOT NULL,
                                image_category VARCHAR(30) NOT NULL CHECK (image_category IN ('EXTERIOR', 'INTERIOR', 'REGISTRATION_PAPER')),
                                is_primary BOOLEAN NOT NULL DEFAULT FALSE,
                                sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE vehicle_features (
                                  vehicle_id BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
                                  feature_id BIGINT NOT NULL REFERENCES features(id) ON DELETE CASCADE,
                                  PRIMARY KEY (vehicle_id, feature_id)
);

CREATE TABLE vehicle_pricing_rules (
                                       id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                       vehicle_id BIGINT NOT NULL UNIQUE REFERENCES vehicles(id) ON DELETE CASCADE,
                                       base_daily_price NUMERIC(15, 2) NOT NULL CHECK (base_daily_price > 0),
                                       weekend_surcharge_pct NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (weekend_surcharge_pct >= 0),
                                       daily_km_limit INT NOT NULL DEFAULT 300 CHECK (daily_km_limit > 0),
                                       extra_km_fee NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (extra_km_fee >= 0),
                                       overtime_hourly_fee NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (overtime_hourly_fee >= 0),
                                       delivery_fee_per_km NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee_per_km >= 0),
                                       max_delivery_km INT NOT NULL DEFAULT 0 CHECK (max_delivery_km >= 0),
                                       reservation_deposit_pct NUMERIC(5, 2) NOT NULL DEFAULT 30.00 CHECK (reservation_deposit_pct BETWEEN 0 AND 100),
                                       updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Cụm 4: Khuyến mãi, đặt xe, giữ lịch và thanh toán
CREATE TABLE promotions (
                            id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                            code VARCHAR(50) NOT NULL UNIQUE,
                            discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('PERCENT', 'FIXED')),
                            discount_value NUMERIC(15, 2) NOT NULL CHECK (discount_value > 0),
                            max_discount_amount NUMERIC(15, 2),
                            min_order_value NUMERIC(15, 2) NOT NULL DEFAULT 0,
                            valid_from TIMESTAMP NOT NULL,
                            valid_to TIMESTAMP NOT NULL,
                            usage_limit INT NOT NULL,
                            used_count INT NOT NULL DEFAULT 0,
                            is_active BOOLEAN NOT NULL DEFAULT TRUE,
                            CHECK (valid_to > valid_from)
);

CREATE TABLE bookings (
                          id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                          booking_code VARCHAR(30) NOT NULL UNIQUE,
                          renter_id BIGINT NOT NULL REFERENCES users(id),
                          vehicle_id BIGINT NOT NULL REFERENCES vehicles(id),
                          promotion_id BIGINT REFERENCES promotions(id),
                          pickup_time TIMESTAMP NOT NULL,
                          return_time TIMESTAMP NOT NULL,
                          actual_return_time TIMESTAMP,
                          delivery_type VARCHAR(20) NOT NULL DEFAULT 'SELF_PICKUP' CHECK (delivery_type IN ('SELF_PICKUP', 'DELIVERY')),
                          delivery_address VARCHAR(300),
                          delivery_lat DOUBLE PRECISION,
                          delivery_lng DOUBLE PRECISION,
                          rental_subtotal NUMERIC(15, 2) NOT NULL,
                          weekend_surcharge NUMERIC(15, 2) NOT NULL DEFAULT 0,
                          delivery_fee NUMERIC(15, 2) NOT NULL DEFAULT 0,
                          discount_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
                          platform_fee NUMERIC(15, 2) NOT NULL DEFAULT 0,
                          total_amount NUMERIC(15, 2) NOT NULL,
                          online_hold_amount NUMERIC(15, 2) NOT NULL,
                          direct_pay_amount NUMERIC(15, 2) NOT NULL,
                          is_overdue BOOLEAN NOT NULL DEFAULT FALSE,
                          status VARCHAR(25) NOT NULL DEFAULT 'PENDING_PAYMENT' CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'DISPUTED')),
                          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                          CHECK (return_time > pickup_time)
);

CREATE TABLE vehicle_availability_blocks (
                                             id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                             vehicle_id BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
                                             booking_id BIGINT REFERENCES bookings(id) ON DELETE CASCADE,
                                             start_time TIMESTAMP NOT NULL,
                                             end_time TIMESTAMP NOT NULL,
                                             block_reason VARCHAR(30) NOT NULL CHECK (block_reason IN ('HOST_MANUAL', 'MAINTENANCE', 'BOOKING_HOLD', 'BOOKING_CONFIRMED')),
                                             expires_at TIMESTAMP,
                                             created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                             CHECK (end_time > start_time)
);

CREATE TABLE booking_status_logs (
                                     id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                     booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
                                     from_status VARCHAR(25),
                                     to_status VARCHAR(25) NOT NULL,
                                     changed_by BIGINT REFERENCES users(id),
                                     reason VARCHAR(500),
                                     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE payment_transactions (
                                      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                      booking_id BIGINT NOT NULL REFERENCES bookings(id),
                                      user_id BIGINT NOT NULL REFERENCES users(id),
                                      tx_type VARCHAR(30) NOT NULL CHECK (tx_type IN ('RESERVATION_PAYMENT', 'RESERVATION_REFUND')),
                                      amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
                                      gateway VARCHAR(30) NOT NULL,
                                      gateway_tx_id VARCHAR(100),
                                      idempotency_key VARCHAR(120) NOT NULL UNIQUE,
                                      status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED')),
                                      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Cụm 5: Hợp đồng, giao nhận, sự cố, đánh giá và thông báo
CREATE TABLE rental_contracts (
                                  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                  booking_id BIGINT NOT NULL UNIQUE REFERENCES bookings(id),
                                  contract_code VARCHAR(30) NOT NULL UNIQUE,
                                  collateral_type VARCHAR(30) NOT NULL DEFAULT 'CASH' CHECK (collateral_type IN ('CASH', 'MOTORBIKE_AND_REG', 'NONE')),
                                  collateral_note VARCHAR(500),
                                  host_confirmed_at TIMESTAMP,
                                  host_ip VARCHAR(45),
                                  renter_confirmed_at TIMESTAMP,
                                  renter_ip VARCHAR(45),
                                  pdf_file_url VARCHAR(500),
                                  status VARCHAR(25) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'HOST_CONFIRMED', 'SIGNED', 'VOIDED')),
                                  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE handover_records (
                                  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                  booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
                                  handover_type VARCHAR(20) NOT NULL CHECK (handover_type IN ('CHECK_IN', 'CHECK_OUT')),
                                  odo_reading INT NOT NULL CHECK (odo_reading >= 0),
                                  fuel_level_pct INT NOT NULL CHECK (fuel_level_pct BETWEEN 0 AND 100),
                                  extra_km_charge NUMERIC(15, 2) NOT NULL DEFAULT 0,
                                  overtime_charge NUMERIC(15, 2) NOT NULL DEFAULT 0,
                                  condition_notes TEXT,
                                  evidence_images_json TEXT,
                                  host_confirmed_at TIMESTAMP,
                                  renter_confirmed_at TIMESTAMP,
                                  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                  UNIQUE (booking_id, handover_type)
);

CREATE TABLE incidents_disputes (
                                    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                    booking_id BIGINT NOT NULL REFERENCES bookings(id),
                                    reported_by BIGINT NOT NULL REFERENCES users(id),
                                    incident_type VARCHAR(30) NOT NULL CHECK (incident_type IN ('DAMAGE', 'TRAFFIC_FINE', 'LATE_RETURN')),
                                    description TEXT NOT NULL,
                                    evidence_urls TEXT,
                                    proposed_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
                                    agreed_amount NUMERIC(15, 2),
                                    host_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
                                    renter_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
                                    resolution_method VARCHAR(30) CHECK (resolution_method IN ('SELF_SETTLED', 'INSURANCE', 'UNRESOLVED_REPORT')),
                                    settlement_pdf_url VARCHAR(500),
                                    resolved_at TIMESTAMP,
                                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE reviews (
                         id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                         booking_id BIGINT NOT NULL REFERENCES bookings(id),
                         reviewer_id BIGINT NOT NULL REFERENCES users(id),
                         target_user_id BIGINT NOT NULL REFERENCES users(id),
                         vehicle_id BIGINT REFERENCES vehicles(id),
                         rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
                         comment TEXT,
                         is_published BOOLEAN NOT NULL DEFAULT FALSE,
                         created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                         UNIQUE (booking_id, reviewer_id)
);

CREATE TABLE notifications (
                               id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                               user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                               type VARCHAR(50) NOT NULL,
                               title VARCHAR(200) NOT NULL,
                               content TEXT NOT NULL,
                               reference_type VARCHAR(50),
                               reference_id BIGINT,
                               is_read BOOLEAN NOT NULL DEFAULT FALSE,
                               created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX idx_vehicles_search ON vehicles (status, city, district);
CREATE INDEX idx_availability_vehicle_time ON vehicle_availability_blocks (vehicle_id, start_time, end_time);
CREATE INDEX idx_availability_hold_expires ON vehicle_availability_blocks (block_reason, expires_at) WHERE block_reason = 'BOOKING_HOLD';
CREATE INDEX idx_bookings_renter ON bookings (renter_id, status);
CREATE INDEX idx_bookings_vehicle ON bookings (vehicle_id, status);
CREATE INDEX idx_notifications_user_unread ON notifications (user_id, is_read, created_at DESC);