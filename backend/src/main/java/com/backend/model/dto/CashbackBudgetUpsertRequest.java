package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class CashbackBudgetUpsertRequest {

    @JsonProperty(required = true)
    @Pattern(regexp = "^\\d{4}-\\d{2}$")
    private String period;

    @JsonProperty(required = true)
    @NotNull
    @DecimalMin(value = "0.00")
    private BigDecimal budgetLimit;

    private Boolean hardCap = Boolean.TRUE;
}
