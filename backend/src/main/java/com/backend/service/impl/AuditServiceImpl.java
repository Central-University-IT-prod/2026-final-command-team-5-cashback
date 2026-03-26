package com.backend.service.impl;

import com.backend.model.dto.AuditEventResponse;
import com.backend.model.dto.AuditEventsResponse;
import com.backend.model.entity.AuditEvent;
import com.backend.model.enums.AuditEntityType;
import com.backend.repository.AuditEventRepository;
import com.backend.service.interfaces.AuditService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AuditServiceImpl implements AuditService {
    private static final DateTimeFormatter PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM", Locale.ROOT);

    private final AuditEventRepository auditEventRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional(readOnly = true)
    public AuditEventsResponse searchAuditEvents(String period, String entityType) {
        AuditEntityType parsedEntityType = parseEntityType(entityType);
        List<AuditEvent> source = parsedEntityType == null
                ? auditEventRepository.findAllByOrderByCreatedAtDesc()
                : auditEventRepository.findByEntityTypeOrderByCreatedAtDesc(parsedEntityType);

        List<AuditEventResponse> items = source.stream()
                .filter(event -> period.equals(event.getCreatedAt().format(PERIOD_FORMATTER)))
                .map(this::toResponse)
                .toList();

        return AuditEventsResponse.builder()
                .items(items)
                .build();
    }

    private AuditEntityType parseEntityType(String entityType) {
        if (entityType == null || entityType.isBlank()) {
            return null;
        }
        try {
            return AuditEntityType.valueOf(entityType.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported entityType value");
        }
    }

    private AuditEventResponse toResponse(AuditEvent event) {
        return AuditEventResponse.builder()
                .eventId(event.getEventId())
                .entityType(event.getEntityType().name().toLowerCase(Locale.ROOT))
                .entityId(event.getEntityId())
                .action(event.getAction())
                .actorId(event.getActorId())
                .beforeJson(readJsonMap(event.getBeforeJson()))
                .afterJson(readJsonMap(event.getAfterJson()))
                .createdAt(event.getCreatedAt())
                .build();
    }

    private Map<String, Object> readJsonMap(String source) {
        if (source == null || source.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(source, new TypeReference<>() {});
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to deserialize audit payload");
        }
    }
}
