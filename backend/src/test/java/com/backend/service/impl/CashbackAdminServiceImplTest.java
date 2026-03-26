package com.backend.service.impl;

import com.backend.model.dto.CashbackBudgetUpsertRequest;
import com.backend.model.dto.CashbackBudgetResponse;
import com.backend.model.dto.CashbackListResponse;
import com.backend.model.dto.CashbackPatchRequest;
import com.backend.model.dto.CashbackResponse;
import com.backend.model.dto.CashbackStatsResponse;
import com.backend.model.dto.CashbackStatusChangeRequest;
import com.backend.model.entity.Cashback;
import com.backend.model.entity.CashbackBudget;
import com.backend.model.entity.CashbackStats;
import com.backend.model.enums.CashbackStatus;
import com.backend.repository.CashbackBudgetRepository;
import com.backend.repository.CashbackRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CashbackAdminServiceImplTest {

    @Mock
    private CashbackRepository cashbackRepository;
    @Mock
    private CashbackBudgetRepository cashbackBudgetRepository;
    @Mock
    private com.backend.repository.CashbackPercentPredictionRepository predictionRepository;
    @Mock
    private com.backend.repository.AuditEventRepository auditEventRepository;
    @Mock
    private com.backend.repository.CashbackStatsRepository cashbackStatsRepository;
    @Mock
    private com.fasterxml.jackson.databind.ObjectMapper objectMapper;

    @InjectMocks
    private CashbackAdminServiceImpl cashbackAdminService;

    @Test
    void listCashbacks_noFilters_returnsAll() {
        Cashback cashback = new Cashback();
        cashback.setCashbackId(UUID.randomUUID());
        cashback.setName("Test");
        cashback.setPeriod("2025-01");
        cashback.setStatus(CashbackStatus.ACTIVE);
        cashback.setCashbackPercentDefault(BigDecimal.TEN);
        when(cashbackRepository.findAll()).thenReturn(List.of(cashback));
        when(cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(cashback.getCashbackId(), "2025-01"))
                .thenReturn(Optional.empty());

        CashbackListResponse response = cashbackAdminService.listCashbacks(null, null);

        assertNotNull(response);
        assertEquals(1, response.getItems().size());
        assertEquals(cashback.getCashbackId(), response.getItems().get(0).getCashbackId());
    }

    @Test
    void listCashbacks_withPeriodAndStatus_filters() {
        when(cashbackRepository.findByPeriodAndStatus("2025-01", CashbackStatus.ACTIVE)).thenReturn(List.of());

        CashbackListResponse response = cashbackAdminService.listCashbacks("2025-01", CashbackStatus.ACTIVE);

        assertNotNull(response);
        assertEquals(0, response.getItems().size());
    }

    @Test
    void listCashbacks_periodOnly_filtersByPeriod() {
        when(cashbackRepository.findByPeriod("2025-02")).thenReturn(List.of());

        CashbackListResponse response = cashbackAdminService.listCashbacks("2025-02", null);

        assertNotNull(response);
        assertEquals(0, response.getItems().size());
    }

    @Test
    void listCashbacks_statusOnly_filtersByStatus() {
        when(cashbackRepository.findByStatus(CashbackStatus.ACTIVE)).thenReturn(List.of());

        CashbackListResponse response = cashbackAdminService.listCashbacks(null, CashbackStatus.ACTIVE);

        assertNotNull(response);
        assertEquals(0, response.getItems().size());
    }

    @Test
    void getCashback_found_returnsResponse() {
        UUID id = UUID.randomUUID();
        Cashback cashback = new Cashback();
        cashback.setCashbackId(id);
        cashback.setName("Test");
        cashback.setPeriod("2025-01");
        cashback.setStatus(CashbackStatus.ACTIVE);
        cashback.setCashbackPercentDefault(BigDecimal.TEN);
        when(cashbackRepository.findById(id)).thenReturn(Optional.of(cashback));
        when(cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(id, "2025-01")).thenReturn(Optional.empty());

        CashbackResponse response = cashbackAdminService.getCashback(id);

        assertNotNull(response);
        assertEquals(id, response.getCashbackId());
    }

    @Test
    void getCashback_notFound_throws404() {
        UUID id = UUID.randomUUID();
        when(cashbackRepository.findById(id)).thenReturn(Optional.empty());

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> cashbackAdminService.getCashback(id));
    }

    @Test
    void getCashbackStats_found_returnsResponse() {
        UUID id = UUID.randomUUID();
        Cashback cashback = new Cashback();
        cashback.setCashbackId(id);
        cashback.setPeriod("2025-01");
        CashbackStats stats = new CashbackStats();
        stats.setImpressions(10L);
        stats.setSelections(2L);
        stats.setSpendOperations(1L);
        when(cashbackRepository.findById(id)).thenReturn(Optional.of(cashback));
        when(cashbackStatsRepository.findByCashbackAndPeriod(cashback, "2025-01")).thenReturn(Optional.of(stats));

        CashbackStatsResponse response = cashbackAdminService.getCashbackStats(id, "2025-01");

        assertNotNull(response);
        assertEquals(10L, response.getImpressions());
        assertEquals(2L, response.getSelections());
    }

    @Test
    void getCashbackStats_nullPeriod_usesCashbackPeriod() {
        UUID id = UUID.randomUUID();
        Cashback cashback = new Cashback();
        cashback.setCashbackId(id);
        cashback.setPeriod("2025-02");
        CashbackStats stats = new CashbackStats();
        when(cashbackRepository.findById(id)).thenReturn(Optional.of(cashback));
        when(cashbackStatsRepository.findByCashbackAndPeriod(cashback, "2025-02")).thenReturn(Optional.of(stats));

        CashbackStatsResponse response = cashbackAdminService.getCashbackStats(id, null);

        assertNotNull(response);
    }

    @Test
    void updateCashback_partialUpdate_savesAndReturns() {
        UUID id = UUID.randomUUID();
        Cashback cashback = new Cashback();
        cashback.setCashbackId(id);
        cashback.setName("Old");
        cashback.setPeriod("2025-01");
        cashback.setStatus(CashbackStatus.ACTIVE);
        cashback.setCashbackPercentMin(BigDecimal.ONE);
        cashback.setCashbackPercentMax(BigDecimal.TEN);
        cashback.setCashbackPercentDefault(BigDecimal.valueOf(5));
        when(cashbackRepository.findById(id)).thenReturn(Optional.of(cashback));
        when(cashbackRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(id, "2025-01")).thenReturn(Optional.empty());
        when(auditEventRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        try {
            when(objectMapper.writeValueAsString(any())).thenReturn("{}");
        } catch (Exception ignored) {}

        CashbackPatchRequest request = new CashbackPatchRequest();
        request.setName("New Name");

        CashbackResponse response = cashbackAdminService.updateCashback(id, request);

        assertNotNull(response);
        assertEquals("New Name", response.getName());
        verify(cashbackRepository).save(any());
    }

    @Test
    void changeCashbackStatus_savesAndReturns() {
        UUID id = UUID.randomUUID();
        Cashback cashback = new Cashback();
        cashback.setCashbackId(id);
        cashback.setName("Test");
        cashback.setPeriod("2025-01");
        cashback.setStatus(CashbackStatus.DRAFT);
        cashback.setCashbackPercentDefault(BigDecimal.TEN);
        when(cashbackRepository.findById(id)).thenReturn(Optional.of(cashback));
        when(cashbackRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(id, "2025-01")).thenReturn(Optional.empty());
        when(auditEventRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        try {
            when(objectMapper.writeValueAsString(any())).thenReturn("{}");
        } catch (Exception ignored) {}

        CashbackStatusChangeRequest request = new CashbackStatusChangeRequest();
        request.setStatus(CashbackStatus.ACTIVE);
        request.setReason("Go live");

        CashbackResponse response = cashbackAdminService.changeCashbackStatus(id, request);

        assertNotNull(response);
        assertEquals(CashbackStatus.ACTIVE, response.getStatus());
        verify(cashbackRepository).save(any());
    }
}
