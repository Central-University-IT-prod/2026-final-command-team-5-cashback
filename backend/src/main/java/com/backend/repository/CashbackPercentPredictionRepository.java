package com.backend.repository;

import com.backend.model.entity.CashbackPercentPrediction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface CashbackPercentPredictionRepository extends JpaRepository<CashbackPercentPrediction, UUID> {
}
