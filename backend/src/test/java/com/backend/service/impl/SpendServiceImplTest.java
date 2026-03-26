package com.backend.service.impl;

import com.backend.model.dto.SpendRequest;
import com.backend.model.dto.SpendResponse;
import com.backend.model.entity.Cashback;
import com.backend.model.entity.CashbackSpendEvent;
import com.backend.model.entity.ClientCashbackProgress;
import com.backend.model.entity.CashbackBudget;
import com.backend.model.entity.ClientCashbackSelection;
import com.backend.model.entity.ClientTotalProgress;
import com.backend.model.entity.User;
import com.backend.model.enums.BudgetState;
import com.backend.model.enums.SelectionState;
import com.backend.repository.CashbackBudgetRepository;
import com.backend.repository.CashbackRepository;
import com.backend.repository.CashbackSpendEventRepository;
import com.backend.repository.ClientCashbackProgressRepository;
import com.backend.repository.ClientCashbackSelectionRepository;
import com.backend.repository.ClientTotalProgressRepository;
import com.backend.repository.CashbackStatsRepository;
import com.backend.repository.AuditEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SpendServiceImplTest {

    @Mock
    private CashbackSpendEventRepository spendEventRepository;
    @Mock
    private ClientCashbackSelectionRepository selectionRepository;
    @Mock
    private ClientCashbackProgressRepository cashbackProgressRepository;
    @Mock
    private ClientTotalProgressRepository totalProgressRepository;
    @Mock
    private CashbackStatsRepository cashbackStatsRepository;
    @Mock
    private CashbackBudgetRepository cashbackBudgetRepository;
    @Mock
    private CashbackRepository cashbackRepository;
    @Mock
    private ClientIdentityService clientIdentityService;
    @Mock
    private AuditEventRepository auditEventRepository;
    @Mock
    private com.fasterxml.jackson.databind.ObjectMapper objectMapper;

    @InjectMocks
    private SpendServiceImpl spendService;

    private UUID clientId;
    private UUID cashbackId;
    private User user;
    private Cashback cashback;
    private CashbackSpendEvent existingEvent;
    private ClientCashbackProgress progress;
    private ClientTotalProgress totalProgress;

    @BeforeEach
    void setUp() {
        clientId = UUID.randomUUID();
        cashbackId = UUID.randomUUID();
        user = new User();
        user.setId(clientId);
        cashback = new Cashback();
        cashback.setCashbackId(cashbackId);
        cashback.setName("Test");
        existingEvent = new CashbackSpendEvent();
        existingEvent.setUser(user);
        existingEvent.setCashback(cashback);
        existingEvent.setPeriod("2025-01");
        existingEvent.setAmountSpent(new BigDecimal("100.00"));
        existingEvent.setCashbackSaved(new BigDecimal("10.00"));
        existingEvent.setSpentAt(LocalDateTime.now());
        progress = new ClientCashbackProgress();
        progress.setTotalSpent(new BigDecimal("100.00"));
        progress.setTotalSaved(new BigDecimal("10.00"));
        progress.setSpendOperations(1L);
        progress.setCashback(cashback);
        totalProgress = new ClientTotalProgress();
        totalProgress.setTotalSpent(new BigDecimal("100.00"));
        totalProgress.setTotalSaved(new BigDecimal("10.00"));
        totalProgress.setSpendOperations(1L);
    }

    @Test
    void spendInCashback_idempotencyKeyReused_returnsCachedResponse() {
        when(spendEventRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.of(existingEvent));
        when(cashbackProgressRepository.findByUser_IdAndCashback_CashbackIdAndPeriod(clientId, cashbackId, "2025-01"))
                .thenReturn(Optional.of(progress));
        when(totalProgressRepository.findByUser_IdAndPeriod(clientId, "2025-01")).thenReturn(Optional.of(totalProgress));

        SpendRequest request = new SpendRequest();
        request.setPeriod("2025-01");
        request.setAmountSpent(new BigDecimal("50.00"));

        SpendResponse response = spendService.spendInCashback(clientId, cashbackId, "idem-123", request);

        assertNotNull(response);
        assertNotNull(response.getEvent());
        assertEquals(cashbackId, response.getEvent().getCashbackId());
        assertEquals("2025-01", response.getEvent().getPeriod());
        verify(spendEventRepository, never()).save(any());
    }

    @Test
    void spendInCashback_idempotencyKeyUsedByAnotherClient_throws409() {
        User otherUser = new User();
        otherUser.setId(UUID.randomUUID());
        existingEvent.setUser(otherUser);
        when(spendEventRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.of(existingEvent));

        SpendRequest request = new SpendRequest();
        request.setPeriod("2025-01");
        request.setAmountSpent(new BigDecimal("50.00"));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> spendService.spendInCashback(clientId, cashbackId, "idem-123", request));
    }

    @Test
    void spendInCashback_cashbackNotFound_throws404() {
        when(spendEventRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.empty());
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(cashbackRepository.findById(cashbackId)).thenReturn(Optional.empty());

        SpendRequest request = new SpendRequest();
        request.setPeriod("2025-01");
        request.setAmountSpent(new BigDecimal("50.00"));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> spendService.spendInCashback(clientId, cashbackId, "idem-123", request));
    }

    @Test
    void spendInCashback_cashbackNotSelected_throws409() {
        when(spendEventRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.empty());
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(cashbackRepository.findById(cashbackId)).thenReturn(Optional.of(cashback));
        when(selectionRepository.findByUser_IdAndCashback_CashbackIdAndPeriod(clientId, cashbackId, "2025-01"))
                .thenReturn(Optional.empty());

        SpendRequest request = new SpendRequest();
        request.setPeriod("2025-01");
        request.setAmountSpent(new BigDecimal("50.00"));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> spendService.spendInCashback(clientId, cashbackId, "idem-123", request));
    }

    @Test
    void spendInCashback_hardCapBudgetExhausted_throws409() {
        when(spendEventRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.empty());
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(cashbackRepository.findById(cashbackId)).thenReturn(Optional.of(cashback));
        ClientCashbackSelection selection = new ClientCashbackSelection();
        selection.setUser(user);
        selection.setCashback(cashback);
        selection.setPeriod("2025-01");
        selection.setSelectedCashbackPercent(new BigDecimal("10"));
        selection.setState(SelectionState.SELECTED);
        when(selectionRepository.findByUser_IdAndCashback_CashbackIdAndPeriod(clientId, cashbackId, "2025-01"))
                .thenReturn(Optional.of(selection));
        CashbackBudget budget = new CashbackBudget();
        budget.setHardCap(true);
        budget.setBudgetAvailable(new BigDecimal("1.00"));
        when(cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(cashbackId, "2025-01"))
                .thenReturn(Optional.of(budget));

        SpendRequest request = new SpendRequest();
        request.setPeriod("2025-01");
        request.setAmountSpent(new BigDecimal("100.00"));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> spendService.spendInCashback(clientId, cashbackId, "idem-123", request));
    }

    @Test
    void spendInCashback_selectionStateNotSelected_throws409() {
        when(spendEventRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.empty());
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(cashbackRepository.findById(cashbackId)).thenReturn(Optional.of(cashback));
        ClientCashbackSelection selection = new ClientCashbackSelection();
        selection.setState(SelectionState.REMOVED);
        when(selectionRepository.findByUser_IdAndCashback_CashbackIdAndPeriod(clientId, cashbackId, "2025-01"))
                .thenReturn(Optional.of(selection));

        SpendRequest request = new SpendRequest();
        request.setPeriod("2025-01");
        request.setAmountSpent(new BigDecimal("50.00"));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> spendService.spendInCashback(clientId, cashbackId, "idem-123", request));
    }

    @Test
    void spendInCashback_idempotency_buildResponseWithNewProgressAndTotal() {
        when(spendEventRepository.findByIdempotencyKey("idem-123")).thenReturn(Optional.of(existingEvent));
        when(cashbackProgressRepository.findByUser_IdAndCashback_CashbackIdAndPeriod(clientId, cashbackId, "2025-01"))
                .thenReturn(Optional.empty());
        when(totalProgressRepository.findByUser_IdAndPeriod(clientId, "2025-01")).thenReturn(Optional.empty());

        SpendRequest request = new SpendRequest();
        request.setPeriod("2025-01");
        request.setAmountSpent(new BigDecimal("50.00"));

        SpendResponse response = spendService.spendInCashback(clientId, cashbackId, "idem-123", request);

        assertNotNull(response);
        assertNotNull(response.getEvent());
        assertNotNull(response.getCashbackProgress());
        assertNotNull(response.getTotals());
        assertEquals(cashbackId, response.getEvent().getCashbackId());
        verify(spendEventRepository, never()).save(any());
    }

}
