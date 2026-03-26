package com.backend.repository;

import com.backend.model.entity.Cashback;
import com.backend.model.entity.CashbackBudget;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CashbackBudgetRepository extends JpaRepository<CashbackBudget, UUID> {
    Optional<CashbackBudget> findByCashbackAndPeriod(Cashback cashback, String period);

    Optional<CashbackBudget> findByCashback_CashbackIdAndPeriod(UUID cashbackId, String period);
}
