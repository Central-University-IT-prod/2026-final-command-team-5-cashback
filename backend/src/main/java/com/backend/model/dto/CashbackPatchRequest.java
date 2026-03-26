package com.backend.model.dto;

import com.backend.model.enums.CashbackStatus;
import com.backend.model.enums.CashbackPercentSource;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.util.UUID;

@Data
public class CashbackPatchRequest {

    @Size(max = 80)
    private String name;

    @Size(max = 80)
    private String engName;

    @Size(max = 140)
    private String subtitle;

    @Size(max = 512)
    private String iconUrl;

    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    private BigDecimal cashbackPercentMin;

    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    private BigDecimal cashbackPercentMax;

    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    private BigDecimal cashbackPercentDefault;

    private CashbackPercentSource cashbackPercentSource;

    private UUID cashbackPercentPredictionId;

    private CashbackStatus status;
}
