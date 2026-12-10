package com.nhkhanh.backend.repository;

import com.nhkhanh.backend.entity.Vehicle;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VehicleRepository extends JpaRepository<Vehicle, Long>, JpaSpecificationExecutor<Vehicle> {

    boolean existsByLicensePlateIgnoreCase(String licensePlate);

    boolean existsByLicensePlateIgnoreCaseAndIdNot(String licensePlate, Long id);

    List<Vehicle> findAllByHostIdOrderByCreatedAtDesc(Long hostId);

    boolean existsByHostId(Long hostId);

    Optional<Vehicle> findByIdAndHostId(Long id, Long hostId);

    @Query(value = "select id from vehicles where id = :id for update", nativeQuery = true)
    Optional<Long> lockForBooking(@Param("id") Long id);
}
