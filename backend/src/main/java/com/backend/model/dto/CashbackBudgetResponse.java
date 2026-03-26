package com.backend.model.dto;

import com.backend.model.enums.BudgetState;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CashbackBudgetResponse {
    private String period;
    private BigDecimal budgetLimit;
    private BigDecimal budgetReserved;
    private BigDecimal budgetSpent;
    private BigDecimal budgetAvailable;
    private Boolean hardCap;
    private BudgetState budgetState;
}
