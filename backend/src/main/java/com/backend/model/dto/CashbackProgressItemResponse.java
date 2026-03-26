package com.backend.model.dto;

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
public class CashbackProgressItemResponse {
    private UUID cashbackId;
    private String name;
    private String engName;
    private BigDecimal totalSpent;
    private BigDecimal totalSaved;
    private Long spendOperations;
}
