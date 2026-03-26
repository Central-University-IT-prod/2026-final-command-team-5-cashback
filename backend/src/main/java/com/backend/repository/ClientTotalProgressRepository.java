package com.backend.repository;

import com.backend.model.entity.ClientTotalProgress;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ClientTotalProgressRepository extends JpaRepository<ClientTotalProgress, UUID> {
    Optional<ClientTotalProgress> findByUser_IdAndPeriod(UUID userId, String period);
}
