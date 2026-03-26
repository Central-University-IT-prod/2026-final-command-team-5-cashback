package com.backend.service.impl;

import com.backend.model.entity.RecommendationSession;
import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.repository.RecommendationSessionRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RecommendationSessionStoreTest {

    @Mock
    private RecommendationSessionRepository recommendationSessionRepository;

    @Mock
    private ClientIdentityService clientIdentityService;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private RecommendationSessionStore store;

    @Test
    void save_resolvesClientAndPersistsSession() throws Exception {
        UUID clientId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();
        User user = new User();
        user.setId(clientId);
        user.setRole(UserRole.USER);
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(objectMapper.writeValueAsString(any())).thenReturn("[]");

        RecommendationSessionStore.RecommendationSnapshot snapshot = RecommendationSessionStore.RecommendationSnapshot.builder()
                .recommendationSessionId(sessionId)
                .clientId(clientId)
                .period("2025-01")
                .items(List.of(RecommendationSessionStore.RecommendationItem.builder()
                        .cashbackId(UUID.randomUUID())
                        .rank(1)
                        .predictedCashbackPercent(BigDecimal.TEN)
                        .build()))
                .build();

        store.save(snapshot);

        ArgumentCaptor<RecommendationSession> captor = ArgumentCaptor.forClass(RecommendationSession.class);
        verify(recommendationSessionRepository).save(captor.capture());
        RecommendationSession saved = captor.getValue();
        assertEquals(sessionId, saved.getRecommendationSessionId());
        assertEquals("2025-01", saved.getPeriod());
        assertEquals(user, saved.getUser());
    }

    @Test
    void get_byClientIdAndPeriod_returnsNullWhenNotFound() {
        when(recommendationSessionRepository.findTopByUser_IdAndPeriodOrderByCreatedAtDesc(any(), any()))
                .thenReturn(Optional.empty());

        RecommendationSessionStore.RecommendationSnapshot result = store.get(UUID.randomUUID(), "2025-01");

        assertNull(result);
    }

    @Test
    void get_bySessionId_returnsSnapshotWhenFound() throws Exception {
        UUID sessionId = UUID.randomUUID();
        UUID clientId = UUID.randomUUID();
        RecommendationSession session = new RecommendationSession();
        session.setRecommendationSessionId(sessionId);
        User user = new User();
        user.setId(clientId);
        session.setUser(user);
        session.setPeriod("2025-01");
        session.setItemsJson("[{\"cashbackId\":\"550e8400-e29b-41d4-a716-446655440000\",\"rank\":1,\"predictedCashbackPercent\":10}]");
        when(recommendationSessionRepository.findById(sessionId)).thenReturn(Optional.of(session));
        when(objectMapper.readValue(any(String.class), any(com.fasterxml.jackson.core.type.TypeReference.class)))
                .thenReturn(List.of(RecommendationSessionStore.RecommendationItem.builder()
                        .cashbackId(UUID.fromString("550e8400-e29b-41d4-a716-446655440000"))
                        .rank(1)
                        .predictedCashbackPercent(BigDecimal.TEN)
                        .build()));

        RecommendationSessionStore.RecommendationSnapshot result = store.get(sessionId);

        assertNotNull(result);
        assertEquals(sessionId, result.getRecommendationSessionId());
        assertEquals(clientId, result.getClientId());
        assertEquals("2025-01", result.getPeriod());
        assertEquals(1, result.getItems().size());
    }
}
