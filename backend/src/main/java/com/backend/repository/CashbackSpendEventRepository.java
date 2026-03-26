package com.backend.repository;

import com.backend.model.entity.CashbackSpendEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CashbackSpendEventRepository extends JpaRepository<CashbackSpendEvent, UUID> {
    Optional<CashbackSpendEvent> findByIdempotencyKey(String idempotencyKey);
}
