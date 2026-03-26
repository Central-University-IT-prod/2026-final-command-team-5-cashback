package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

import java.util.UUID;

@Data
public class ActivateCashbackRequest {

    @JsonProperty(required = true)
    @NotNull
    private UUID clientId;

    @JsonProperty(required = true)
    @Pattern(regexp = "^\\d{4}-\\d{2}$")
    private String period;
}
