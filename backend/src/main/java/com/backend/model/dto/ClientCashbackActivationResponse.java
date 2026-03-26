package com.backend.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClientCashbackActivationResponse {
    private UUID activationId;
    private UUID clientId;
    private UUID cashbackId;
    private String period;
    private String state;
    private LocalDateTime activatedAt;
}
