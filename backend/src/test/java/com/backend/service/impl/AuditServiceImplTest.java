package com.backend.service.impl;

import com.backend.model.dto.AuditEventsResponse;
import com.backend.model.entity.AuditEvent;
import com.backend.model.enums.AuditEntityType;
import com.backend.repository.AuditEventRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuditServiceImplTest {

    @Mock
    private AuditEventRepository auditEventRepository;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private AuditServiceImpl auditService;

    @Test
    void searchAuditEvents_nullEntityType_returnsAllFilteredByPeriod() {
        AuditEvent event = new AuditEvent();
        event.setEventId(UUID.randomUUID());
        event.setEntityType(AuditEntityType.CASHBACK);
        event.setEntityId(UUID.randomUUID().toString());
        event.setAction("CREATE");
        event.setCreatedAt(LocalDateTime.of(2025, 1, 15, 10, 0));
        when(auditEventRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(event));

        AuditEventsResponse response = auditService.searchAuditEvents("2025-01", null);

        assertNotNull(response);
        assertEquals(1, response.getItems().size());
        assertEquals("2025-01", response.getItems().get(0).getCreatedAt().toLocalDate().toString().substring(0, 7));
    }

    @Test
    void searchAuditEvents_blankEntityType_usesNull() {
        when(auditEventRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of());

        AuditEventsResponse response = auditService.searchAuditEvents("2025-02", "  ");

        assertNotNull(response);
        assertEquals(0, response.getItems().size());
    }

    @Test
    void searchAuditEvents_validEntityType_filtersByType() {
        when(auditEventRepository.findByEntityTypeOrderByCreatedAtDesc(AuditEntityType.CASHBACK)).thenReturn(List.of());

        AuditEventsResponse response = auditService.searchAuditEvents("2025-01", "cashback");

        assertNotNull(response);
        assertEquals(0, response.getItems().size());
    }

    @Test
    void searchAuditEvents_invalidEntityType_throws400() {
        assertThatThrownBy(() -> auditService.searchAuditEvents("2025-01", "INVALID_TYPE"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertEquals(HttpStatus.BAD_REQUEST, ((ResponseStatusException) ex).getStatusCode()));
    }
}
