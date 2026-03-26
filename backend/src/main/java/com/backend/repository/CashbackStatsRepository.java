package com.backend.repository;

import com.backend.model.entity.Cashback;
import com.backend.model.entity.CashbackStats;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CashbackStatsRepository extends JpaRepository<CashbackStats, UUID> {
    Optional<CashbackStats> findByCashbackAndPeriod(Cashback cashback, String period);

    Optional<CashbackStats> findByCashback_CashbackIdAndPeriod(UUID cashbackId, String period);
}
