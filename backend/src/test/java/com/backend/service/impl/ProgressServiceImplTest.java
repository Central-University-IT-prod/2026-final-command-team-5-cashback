package com.backend.service.impl;

import com.backend.model.dto.ProgressResponse;
import com.backend.model.entity.Cashback;
import com.backend.model.entity.ClientCashbackProgress;
import com.backend.model.entity.ClientTotalProgress;
import com.backend.model.entity.User;
import com.backend.repository.ClientCashbackProgressRepository;
import com.backend.repository.ClientTotalProgressRepository;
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
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProgressServiceImplTest {

    @Mock
    private ClientIdentityService clientIdentityService;

    @Mock
    private ClientCashbackProgressRepository cashbackProgressRepository;

    @Mock
    private ClientTotalProgressRepository totalProgressRepository;

    @InjectMocks
    private ProgressServiceImpl progressService;

    @Test
    void getProgress_noTotals_returnsZeroTotals() {
        UUID clientId = UUID.randomUUID();
        User user = new User();
        user.setId(clientId);
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        when(cashbackProgressRepository.findByUser_IdAndPeriod(clientId, "2025-01")).thenReturn(List.of());
        when(totalProgressRepository.findByUser_IdAndPeriod(clientId, "2025-01")).thenReturn(Optional.empty());

        ProgressResponse response = progressService.getProgress(clientId, "2025-01");

        assertNotNull(response);
        assertEquals(clientId, response.getClientId());
        assertEquals("2025-01", response.getPeriod());
        assertEquals(0, response.getItems().size());
        assertEquals(BigDecimal.ZERO.setScale(2), response.getTotals().getTotalSpent());
        assertEquals(0L, response.getTotals().getSpendOperations());
    }

    @Test
    void getProgress_withTotalsAndItems_returnsMappedResponse() {
        UUID clientId = UUID.randomUUID();
        User user = new User();
        user.setId(clientId);
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);

        ClientCashbackProgress progress = new ClientCashbackProgress();
        progress.setTotalSpent(new BigDecimal("100.00"));
        progress.setTotalSaved(new BigDecimal("10.00"));
        progress.setSpendOperations(2L);
        Cashback cashback = new Cashback();
        cashback.setCashbackId(UUID.randomUUID());
        cashback.setName("Test");
        cashback.setEngName("Test Eng");
        progress.setCashback(cashback);
        when(cashbackProgressRepository.findByUser_IdAndPeriod(clientId, "2025-01")).thenReturn(List.of(progress));

        ClientTotalProgress total = new ClientTotalProgress();
        total.setTotalSpent(new BigDecimal("500.00"));
        total.setTotalSaved(new BigDecimal("50.00"));
        total.setSpendOperations(5L);
        when(totalProgressRepository.findByUser_IdAndPeriod(clientId, "2025-01")).thenReturn(Optional.of(total));

        ProgressResponse response = progressService.getProgress(clientId, "2025-01");

        assertEquals(1, response.getItems().size());
        assertEquals(new BigDecimal("100.00"), response.getItems().get(0).getTotalSpent());
        assertEquals(new BigDecimal("500.00"), response.getTotals().getTotalSpent());
        assertEquals(5L, response.getTotals().getSpendOperations());
    }

    @Test
    void getProgress_itemWithNullTotalSpent_usesZero() {
        UUID clientId = UUID.randomUUID();
        User user = new User();
        user.setId(clientId);
        when(clientIdentityService.resolveClient(clientId)).thenReturn(user);
        ClientCashbackProgress progress = new ClientCashbackProgress();
        progress.setTotalSpent(null);
        progress.setTotalSaved(null);
        progress.setSpendOperations(0L);
        Cashback cashback = new Cashback();
        cashback.setCashbackId(UUID.randomUUID());
        cashback.setName("Cat");
        cashback.setEngName("Cat");
        progress.setCashback(cashback);
        when(cashbackProgressRepository.findByUser_IdAndPeriod(clientId, "2025-01")).thenReturn(List.of(progress));
        when(totalProgressRepository.findByUser_IdAndPeriod(clientId, "2025-01")).thenReturn(Optional.empty());

        ProgressResponse response = progressService.getProgress(clientId, "2025-01");

        assertNotNull(response);
        assertEquals(1, response.getItems().size());
        assertEquals(BigDecimal.ZERO.setScale(2), response.getItems().get(0).getTotalSpent());
        assertEquals(BigDecimal.ZERO.setScale(2), response.getItems().get(0).getTotalSaved());
    }
}
