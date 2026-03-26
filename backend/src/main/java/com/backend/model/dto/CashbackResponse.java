package com.backend.model.dto;

import com.backend.model.enums.CashbackStatus;
import com.backend.model.enums.CashbackPercentSource;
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
public class CashbackResponse {
    private UUID cashbackId;
    private String name;
    private String engName;
    private String subtitle;
    private String iconUrl;
    private CashbackStatus status;
    private BigDecimal cashbackPercentMin;
    private BigDecimal cashbackPercentMax;
    private BigDecimal cashbackPercentDefault;
    private CashbackPercentSource cashbackPercentSource;
    private String cashbackPercentModelVersion;
    private String period;
    private CashbackBudgetResponse budget;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
