package com.backend.model.dto;

import com.backend.model.enums.SelectionState;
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
public class ClientCashbackSelectionResponse {
    private UUID selectionId;
    private UUID clientId;
    private UUID cashbackId;
    private String period;
    private UUID recommendationSessionId;
    private Integer sourceRank;
    private BigDecimal selectedCashbackPercent;
    private SelectionState state;
    private LocalDateTime selectedAt;
}
