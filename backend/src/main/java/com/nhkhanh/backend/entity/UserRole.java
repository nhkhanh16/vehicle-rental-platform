package com.nhkhanh.backend.entity;

public enum UserRole {
    RENTER, HOST, STAFF, ADMIN;

    public boolean canRentVehicles() {
        return this == RENTER || this == HOST;
    }
}

