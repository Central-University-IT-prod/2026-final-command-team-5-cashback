package com.backend.service.impl;

import com.backend.model.dto.PersonalizedCashbacksResponse;
import com.backend.model.dto.SelectCashbacksRequest;
import com.backend.model.dto.SelectionResponse;
import com.backend.model.entity.Cashback;
import com.backend.model.entity.ClientCashbackSelection;
import com.backend.model.entity.User;
import com.backend.model.enums.CashbackStatus;
import com.backend.model.enums.SelectionState;
import com.backend.model.enums.UserRole;
import com.backend.repository.CashbackBudgetRepository;
import com.backend.repository.CashbackRepository;
import com.backend.repository.CashbackStatsRepository;
import com.backend.repository.ClientCashbackSelectionRepository;
import com.backend.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CashbackClientServiceImplTest {

    @Mock
    private CashbackRepository cashbackRepository;
    @Mock
    private CashbackBudgetRepository cashbackBudgetRepository;
    @Mock
    private CashbackStatsRepository cashbackStatsRepository;
    @Mock
    private ClientCashbackSelectionRepository selectionRepository;
    @Mock
    private ClientIdentityService clientIdentityService;
    @Mock
    private RecommendationSessionStore recommendationSessionStore;
    @Mock
    private com.backend.repository.AuditEventRepository auditEventRepository;
    @Mock
    private ObjectMapper objectMapper;
    @Mock
    private ModelServiceClient modelServiceClient;
    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private CashbackClientServiceImpl cashbackClientService;

    private UUID clientId;
    private User user;
    private Cashback cashback;

    @BeforeEach
    void setUp() {
        clientId = UUID.randomUUID();
        user = new User();
        user.setId(clientId);
        user.setEmail("u@example.com");
        user.setRole(UserRole.USER);
        user.setPartyRk(null);

        cashback = new Cashback();
        cashback.setCashbackId(UUID.randomUUID());
        cashback.setName("Test Cashback");
        cashback.setEngName("Test");
        cashback.setCashbackPercentDefault(BigDecimal.TEN);
        cashback.setStatus(CashbackStatus.ACTIVE);
    }

    @Test
    void getCashbacks_returnsPersonalizedResponseWithStubRanking() {
        when(cashbackRepository.findByPeriodAndStatus("2025-01", CashbackStatus.ACTIVE))
                .thenReturn(List.of(cashback));
        when(userRepository.countByRoleAndPartyRkIsNotNull(UserRole.USER)).thenReturn(0L);
        when(userRepository.countByRole(UserRole.USER)).thenReturn(1L);
        when(cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(cashback.getCashbackId(), "2025-01"))
                .thenReturn(Optional.empty());
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(cashbackStatsRepository.findByCashbackAndPeriod(cashback, "2025-01")).thenReturn(Optional.empty());
        when(cashbackStatsRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        PersonalizedCashbacksResponse response = cashbackClientService.getCashbacks(clientId, "2025-01");

        assertNotNull(response);
        assertEquals(clientId, response.getClientId());
        assertEquals("2025-01", response.getPeriod());
        assertEquals(1, response.getItems().size());
        assertEquals(cashback.getCashbackId(), response.getItems().get(0).getCashbackId());
        assertEquals(1, response.getItems().get(0).getRank());
        verify(recommendationSessionStore).save(any());
    }

    @Test
    void getCashbacks_noActiveCashbacks_throws409() {
        when(cashbackRepository.findByPeriodAndStatus("2025-01", CashbackStatus.ACTIVE)).thenReturn(List.of());
        when(userRepository.countByRoleAndPartyRkIsNotNull(UserRole.USER)).thenReturn(0L);
        when(userRepository.countByRole(UserRole.USER)).thenReturn(1L);
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> cashbackClientService.getCashbacks(clientId, "2025-01"));
    }

    @Test
    void selectCashbacks_recommendationSessionNotFound_throws409() {
        when(selectionRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.empty());
        when(recommendationSessionStore.get(any(UUID.class))).thenReturn(null);

        SelectCashbacksRequest request = new SelectCashbacksRequest();
        request.setPeriod("2025-01");
        request.setRecommendationSessionId(UUID.randomUUID());
        request.setCashbackIds(List.of(cashback.getCashbackId()));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> cashbackClientService.selectCashbacks(clientId, "idem-123", request));
    }

    @Test
    void selectCashbacks_idempotencyKeyUsedByAnotherClient_throws409() {
        User otherUser = new User();
        otherUser.setId(UUID.randomUUID());
        ClientCashbackSelection existing = new ClientCashbackSelection();
        existing.setUser(otherUser);
        existing.setCashback(cashback);
        existing.setPeriod("2025-01");
        when(selectionRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.of(existing));

        SelectCashbacksRequest request = new SelectCashbacksRequest();
        request.setPeriod("2025-01");
        request.setRecommendationSessionId(UUID.randomUUID());
        request.setCashbackIds(List.of(cashback.getCashbackId()));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> cashbackClientService.selectCashbacks(clientId, "idem-123", request));
    }

    @Test
    void selectCashbacks_idempotencyKeyReused_returnsExistingResponse() {
        ClientCashbackSelection existing = new ClientCashbackSelection();
        existing.setUser(user);
        existing.setCashback(cashback);
        existing.setPeriod("2025-01");
        existing.setRecommendationSessionId(UUID.randomUUID());
        existing.setState(SelectionState.SELECTED);
        when(selectionRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.of(existing));
        when(selectionRepository.findByUser_IdAndPeriodAndState(user.getId(), "2025-01", SelectionState.SELECTED))
                .thenReturn(List.of(existing));

        SelectCashbacksRequest request = new SelectCashbacksRequest();
        request.setPeriod("2025-01");
        request.setRecommendationSessionId(existing.getRecommendationSessionId());
        request.setCashbackIds(List.of(cashback.getCashbackId()));

        SelectionResponse response = cashbackClientService.selectCashbacks(clientId, "idem-123", request);

        assertNotNull(response);
        assertEquals("2025-01", response.getPeriod());
        assertEquals(clientId, response.getClientId());
    }

    @Test
    void getSelectedCashbacks_emptySelections_returnsEmpty() {
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(selectionRepository.findByUser_IdAndPeriodAndState(clientId, "2025-01", SelectionState.SELECTED))
                .thenReturn(List.of());

        SelectionResponse response = cashbackClientService.getSelectedCashbacks(clientId, "2025-01");

        assertNotNull(response);
        assertEquals(clientId, response.getClientId());
        assertEquals("2025-01", response.getPeriod());
        assertTrue(response.getItems() == null || response.getItems().isEmpty());
    }

    @Test
    void selectCashbacks_wrongPeriodInSession_throws409() {
        when(selectionRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.empty());
        UUID sessionId = UUID.randomUUID();
        when(recommendationSessionStore.get(sessionId)).thenReturn(
                RecommendationSessionStore.RecommendationSnapshot.builder()
                        .recommendationSessionId(sessionId)
                        .clientId(clientId)
                        .period("2024-12")
                        .items(List.of())
                        .build());

        SelectCashbacksRequest request = new SelectCashbacksRequest();
        request.setPeriod("2025-01");
        request.setRecommendationSessionId(sessionId);
        request.setCashbackIds(List.of(cashback.getCashbackId()));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> cashbackClientService.selectCashbacks(clientId, "idem-123", request));
    }

    @Test
    void selectCashbacks_moreThanThreeIds_throws400() {
        when(selectionRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.empty());
        UUID sessionId = UUID.randomUUID();
        when(recommendationSessionStore.get(sessionId)).thenReturn(
                RecommendationSessionStore.RecommendationSnapshot.builder()
                        .recommendationSessionId(sessionId)
                        .clientId(clientId)
                        .period("2025-01")
                        .items(List.of(
                                RecommendationSessionStore.RecommendationItem.builder().cashbackId(cashback.getCashbackId()).rank(1).build(),
                                RecommendationSessionStore.RecommendationItem.builder().cashbackId(UUID.randomUUID()).rank(2).build(),
                                RecommendationSessionStore.RecommendationItem.builder().cashbackId(UUID.randomUUID()).rank(3).build(),
                                RecommendationSessionStore.RecommendationItem.builder().cashbackId(UUID.randomUUID()).rank(4).build()))
                        .build());

        SelectCashbacksRequest request = new SelectCashbacksRequest();
        request.setPeriod("2025-01");
        request.setRecommendationSessionId(sessionId);
        request.setCashbackIds(List.of(cashback.getCashbackId(), UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID()));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> cashbackClientService.selectCashbacks(clientId, "idem-123", request));
    }

    @Test
    void getCashbacks_exhaustedBudgetExcluded_fromResults() {
        Cashback other = new Cashback();
        other.setCashbackId(UUID.randomUUID());
        other.setName("Other");
        other.setEngName("Other");
        other.setCashbackPercentDefault(BigDecimal.ONE);
        other.setStatus(CashbackStatus.ACTIVE);
        when(cashbackRepository.findByPeriodAndStatus("2025-01", CashbackStatus.ACTIVE))
                .thenReturn(List.of(cashback, other));
        when(userRepository.countByRoleAndPartyRkIsNotNull(UserRole.USER)).thenReturn(0L);
        when(userRepository.countByRole(UserRole.USER)).thenReturn(1L);
        when(cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(cashback.getCashbackId(), "2025-01"))
                .thenReturn(Optional.empty());
        com.backend.model.entity.CashbackBudget exhaustedBudget = new com.backend.model.entity.CashbackBudget();
        exhaustedBudget.setBudgetState(com.backend.model.enums.BudgetState.EXHAUSTED);
        when(cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(other.getCashbackId(), "2025-01"))
                .thenReturn(Optional.of(exhaustedBudget));
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(cashbackStatsRepository.findByCashbackAndPeriod(cashback, "2025-01")).thenReturn(Optional.empty());
        when(cashbackStatsRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        PersonalizedCashbacksResponse response = cashbackClientService.getCashbacks(clientId, "2025-01");

        assertNotNull(response);
        assertEquals(1, response.getItems().size());
        assertEquals(cashback.getCashbackId(), response.getItems().get(0).getCashbackId());
    }

    @Test
    void getSelectedCashbacks_withSelections_returnsItems() {
        ClientCashbackSelection sel = new ClientCashbackSelection();
        sel.setUser(user);
        sel.setCashback(cashback);
        sel.setPeriod("2025-01");
        sel.setSelectedCashbackPercent(BigDecimal.TEN);
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(selectionRepository.findByUser_IdAndPeriodAndState(clientId, "2025-01", SelectionState.SELECTED))
                .thenReturn(List.of(sel));

        SelectionResponse response = cashbackClientService.getSelectedCashbacks(clientId, "2025-01");

        assertNotNull(response);
        assertEquals(clientId, response.getClientId());
        assertEquals("2025-01", response.getPeriod());
        assertNotNull(response.getItems());
        assertEquals(1, response.getItems().size());
    }
}
