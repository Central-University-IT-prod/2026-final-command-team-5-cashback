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
public class SpendEventResponse {
    private UUID spendEventId;
    private UUID clientId;
    private UUID cashbackId;
    private String period;
    private BigDecimal amountSpent;
    private BigDecimal cashbackPercentApplied;
    private BigDecimal cashbackSaved;
    private LocalDateTime spentAt;
}
