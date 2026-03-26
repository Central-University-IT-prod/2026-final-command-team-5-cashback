package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ModelCashbackPrediction {
    private String category;
    private double score;

    @JsonProperty("pred_expected_cashback")
    private Double predictedExpectedCashback;
}
