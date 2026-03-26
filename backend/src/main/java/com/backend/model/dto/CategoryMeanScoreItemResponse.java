package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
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
public class CategoryMeanScoreItemResponse {

    @JsonProperty("cashback_id")
    private UUID cashbackId;

    @JsonProperty("cat_name")
    private String catName;

    @JsonProperty("mean_score")
    private BigDecimal meanScore;
}
