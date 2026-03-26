package com.backend.repository;

import com.backend.model.entity.Cashback;
import com.backend.model.enums.CashbackStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CashbackRepository extends JpaRepository<Cashback, UUID> {
    List<Cashback> findByStatus(CashbackStatus status);

    List<Cashback> findByPeriod(String period);

    List<Cashback> findByPeriodAndStatus(String period, CashbackStatus status);
}
