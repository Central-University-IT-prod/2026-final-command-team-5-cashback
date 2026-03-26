package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;
import java.util.UUID;

@Data
public class SelectCashbacksRequest {
    @JsonProperty(required = true)
    @Pattern(regexp = "^\\d{4}-\\d{2}$")
    private String period;

    @JsonProperty(required = true)
    @NotNull
    private UUID recommendationSessionId;

    @JsonProperty(required = true)
    @NotNull
    @Size(min = 1, max = 3)
    private List<UUID> cashbackIds;
}
