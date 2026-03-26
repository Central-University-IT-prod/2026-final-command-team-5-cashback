package com.backend.model.dto;

import com.backend.model.enums.CashbackStatus;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CashbackStatusChangeRequest {

    @JsonProperty(required = true)
    @NotNull
    private CashbackStatus status;

    @JsonProperty(required = true)
    @NotBlank
    @Size(max = 256)
    private String reason;
}
