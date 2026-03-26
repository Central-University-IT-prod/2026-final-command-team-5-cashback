package com.backend.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CashbackStatsResponse {
    private String period;
    private Long impressions;
    private Long selections;
    private BigDecimal selectionRate;
    private Long spendOperations;
    private BigDecimal gmvFact;
    private BigDecimal cashbackFact;
    private BigDecimal costRateFact;
}
