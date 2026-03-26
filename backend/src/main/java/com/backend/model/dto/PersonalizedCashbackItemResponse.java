package com.backend.model.dto;

import com.backend.model.enums.BudgetState;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PersonalizedCashbackItemResponse {
    private UUID cashbackId;
    private String name;
    private String engName;
    private String subtitle;
    private String iconUrl;
    private BigDecimal predictedCashbackPercent;
    private BigDecimal predictedUserSpend;
    private Integer rank;
    private BudgetState budgetState;
}
