package com.backend.repository;

import com.backend.model.entity.RecommendationSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface RecommendationSessionRepository extends JpaRepository<RecommendationSession, UUID> {
    Optional<RecommendationSession> findTopByUser_IdAndPeriodOrderByCreatedAtDesc(UUID userId, String period);
}
