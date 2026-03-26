package com.backend.service.impl;

import com.backend.model.dto.ModelRecommendationRequest;
import com.backend.model.dto.ModelRecommendationResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Optional;

@Component
@Slf4j
public class ModelServiceClient {

    private final RestClient restClient;

    public ModelServiceClient(@Qualifier("modelRestClient") RestClient restClient) {
        this.restClient = restClient;
    }

    public Optional<ModelRecommendationResponse> getRecommendations(ModelRecommendationRequest request) {
        try {
            ModelRecommendationResponse response = restClient.post()
                    .uri("/v1/cashbacks/recommendations")
                    .body(request)
                    .retrieve()
                    .body(ModelRecommendationResponse.class);
            return Optional.ofNullable(response);
        } catch (Exception e) {
            log.warn("Model service unavailable, falling back to random ranking: {}", e.getMessage());
            return Optional.empty();
        }
    }
}
