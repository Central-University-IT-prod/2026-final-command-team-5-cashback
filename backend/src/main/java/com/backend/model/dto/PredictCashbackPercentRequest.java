package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class PredictCashbackPercentRequest {

    @JsonProperty(required = true)
    @Pattern(regexp = "^\\d{4}-\\d{2}$")
    private String period;

    @JsonProperty(required = true)
    @NotBlank
    @Size(max = 80)
    private String name;

    @Size(max = 140)
    private String subtitle;

    private String audience;

    @DecimalMin(value = "0.00")
    private BigDecimal budgetLimit;

    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    private BigDecimal cashbackPercentMinHint;

    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    private BigDecimal cashbackPercentMaxHint;
}
