package com.backend.repository;

import com.backend.model.entity.ClientCashbackSelection;
import com.backend.model.enums.SelectionState;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClientCashbackSelectionRepository extends JpaRepository<ClientCashbackSelection, UUID> {
    Optional<ClientCashbackSelection> findByIdempotencyKey(String idempotencyKey);

    List<ClientCashbackSelection> findByUser_IdAndPeriod(UUID userId, String period);

    List<ClientCashbackSelection> findByUser_IdAndPeriodAndState(UUID userId, String period, SelectionState state);

    Optional<ClientCashbackSelection> findByUser_IdAndCashback_CashbackIdAndPeriod(UUID userId, UUID cashbackId, String period);
}
