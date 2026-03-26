package com.backend.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SpendResponse {
    private SpendEventResponse event;
    private CashbackProgressItemResponse cashbackProgress;
    private ProgressTotalsResponse totals;
}
