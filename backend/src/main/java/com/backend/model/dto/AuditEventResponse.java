package com.backend.model.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AuditEventResponse {
    private UUID eventId;
    private String entityType;
    private String entityId;
    private String action;
    private String actorId;
    private Map<String, Object> beforeJson;
    private Map<String, Object> afterJson;
    private LocalDateTime createdAt;
}
