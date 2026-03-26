package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ModelRecommendationRequest {
    private List<Map<String, Object>> pairs;

    @JsonProperty("top_k")
    private int topK;

    @JsonProperty("client_id")
    private Long clientId;

    private String month;
}
