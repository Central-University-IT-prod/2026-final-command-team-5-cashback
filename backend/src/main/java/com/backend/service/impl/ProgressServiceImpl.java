package com.backend.service.impl;

import com.backend.model.dto.CashbackProgressItemResponse;
import com.backend.model.dto.ProgressResponse;
import com.backend.model.dto.ProgressTotalsResponse;
import com.backend.model.entity.ClientCashbackProgress;
import com.backend.model.entity.ClientTotalProgress;
import com.backend.model.entity.User;
import com.backend.repository.ClientCashbackProgressRepository;
import com.backend.repository.ClientTotalProgressRepository;
import com.backend.service.interfaces.ProgressService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProgressServiceImpl implements ProgressService {
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

    private final ClientIdentityService clientIdentityService;
    private final ClientCashbackProgressRepository cashbackProgressRepository;
    private final ClientTotalProgressRepository totalProgressRepository;

    @Override
    @Transactional(readOnly = true)
    public ProgressResponse getProgress(UUID clientId, String period) {
        User user = clientIdentityService.resolveClient(clientId);

        List<ClientCashbackProgress> progressItems = cashbackProgressRepository.findByUser_IdAndPeriod(user.getId(), period);
        List<CashbackProgressItemResponse> items = progressItems.stream()
                .map(this::toProgressItemResponse)
                .toList();

        ClientTotalProgress totals = totalProgressRepository.findByUser_IdAndPeriod(user.getId(), period).orElse(null);
        ProgressTotalsResponse totalsResponse = totals == null
                ? ProgressTotalsResponse.builder().totalSpent(ZERO).totalSaved(ZERO).spendOperations(0L).build()
                : ProgressTotalsResponse.builder()
                .totalSpent(scaleMoney(totals.getTotalSpent()))
                .totalSaved(scaleMoney(totals.getTotalSaved()))
                .spendOperations(totals.getSpendOperations())
                .build();

        return ProgressResponse.builder()
                .clientId(clientId)
                .period(period)
                .totals(totalsResponse)
                .items(items)
                .build();
    }

    private CashbackProgressItemResponse toProgressItemResponse(ClientCashbackProgress progress) {
        return CashbackProgressItemResponse.builder()
                .cashbackId(progress.getCashback().getCashbackId())
                .name(progress.getCashback().getName())
                .engName(progress.getCashback().getEngName())
                .totalSpent(scaleMoney(progress.getTotalSpent()))
                .totalSaved(scaleMoney(progress.getTotalSaved()))
                .spendOperations(progress.getSpendOperations())
                .build();
    }

    private BigDecimal scaleMoney(BigDecimal value) {
        if (value == null) {
            return ZERO;
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }
}
