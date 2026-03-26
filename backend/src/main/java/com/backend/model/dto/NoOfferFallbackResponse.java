package com.backend.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NoOfferFallbackResponse {
    private String code;
    private String message;
    private Fallback fallback;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Fallback {
        private String type;
        private BigDecimal cashbackPercent;
    }
}
