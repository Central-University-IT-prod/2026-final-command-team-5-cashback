package com.backend.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SelectionResponse {
    private UUID clientId;
    private String period;
    private UUID recommendationSessionId;
    private Integer selectionLimit;
    private List<ClientCashbackSelectionResponse> items;
}
