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
public class ProgressTotalsResponse {
    private BigDecimal totalSpent;
    private BigDecimal totalSaved;
    private Long spendOperations;
}
