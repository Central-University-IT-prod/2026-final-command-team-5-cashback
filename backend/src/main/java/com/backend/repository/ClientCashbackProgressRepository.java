package com.backend.repository;

import com.backend.model.entity.ClientCashbackProgress;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClientCashbackProgressRepository extends JpaRepository<ClientCashbackProgress, UUID> {
    Optional<ClientCashbackProgress> findByUser_IdAndCashback_CashbackIdAndPeriod(UUID userId, UUID cashbackId, String period);

    List<ClientCashbackProgress> findByUser_IdAndPeriod(UUID userId, String period);
}
