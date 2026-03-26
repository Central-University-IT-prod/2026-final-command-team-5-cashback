package com.backend.service.impl;

import com.backend.model.entity.RecommendationSession;
import com.backend.repository.RecommendationSessionRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RecommendationSessionStore {
    private final RecommendationSessionRepository recommendationSessionRepository;
    private final ClientIdentityService clientIdentityService;
    private final ObjectMapper objectMapper;

    @Transactional
    public void save(RecommendationSnapshot snapshot) {
        RecommendationSession session = new RecommendationSession();
        session.setRecommendationSessionId(snapshot.getRecommendationSessionId());
        session.setUser(clientIdentityService.resolveClient(snapshot.getClientId()));
        session.setPeriod(snapshot.getPeriod());
        session.setItemsJson(toJson(snapshot.getItems()));
        recommendationSessionRepository.save(session);
    }

    @Transactional(readOnly = true)
    public RecommendationSnapshot get(UUID clientId, String period) {
        return recommendationSessionRepository.findTopByUser_IdAndPeriodOrderByCreatedAtDesc(clientId, period)
                .map(this::toSnapshot)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public RecommendationSnapshot get(UUID recommendationSessionId) {
        return recommendationSessionRepository.findById(recommendationSessionId)
                .map(this::toSnapshot)
                .orElse(null);
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecommendationSnapshot {
        private UUID recommendationSessionId;
        private UUID clientId;
        private String period;
        private List<RecommendationItem> items;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecommendationItem {
        private UUID cashbackId;
        private Integer rank;
        private BigDecimal predictedCashbackPercent;
    }

    private RecommendationSnapshot toSnapshot(RecommendationSession session) {
        return RecommendationSnapshot.builder()
                .recommendationSessionId(session.getRecommendationSessionId())
                .clientId(session.getUser().getId())
                .period(session.getPeriod())
                .items(fromJson(session.getItemsJson()))
                .build();
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to serialize recommendation session");
        }
    }

    private List<RecommendationItem> fromJson(String source) {
        try {
            return objectMapper.readValue(source, new TypeReference<>() {});
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to deserialize recommendation session");
        }
    }
}
