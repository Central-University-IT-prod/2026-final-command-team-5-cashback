package com.backend.model.dto;

import com.backend.model.enums.CashbackStatus;
import com.backend.model.enums.CashbackPercentSource;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.util.UUID;

@Data
public class CashbackCreateRequest {

    @JsonProperty(required = true)
    @NotNull
    @Size(max = 80)
    private String name;

    @Size(max = 80)
    private String engName;

    @Size(max = 140)
    private String subtitle;

    @Size(max = 512)
    private String iconUrl;

    @JsonProperty(required = true)
    @NotNull
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    private BigDecimal cashbackPercentMin;

    @JsonProperty(required = true)
    @NotNull
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    private BigDecimal cashbackPercentMax;

    @JsonProperty(required = true)
    @NotNull
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    private BigDecimal cashbackPercentDefault;

    private CashbackPercentSource cashbackPercentSource = CashbackPercentSource.MANUAL;

    private UUID cashbackPercentPredictionId;

    @JsonProperty(required = true)
    @Pattern(regexp = "^\\d{4}-\\d{2}$")
    private String period;

    private CashbackStatus status;

    @JsonProperty(required = true)
    @NotNull
    @Valid
    private CashbackBudgetUpsertRequest budget;
}
