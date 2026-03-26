package com.backend.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PredictCashbackPercentResponse {
    private UUID predictionId;
    private BigDecimal predictedCashbackPercent;
    private BigDecimal suggestedCashbackPercentMin;
    private BigDecimal suggestedCashbackPercentMax;
    private BigDecimal confidence;
    private String modelVersion;
    private LocalDateTime predictedAt;
}
