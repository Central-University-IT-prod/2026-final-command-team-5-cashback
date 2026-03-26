package com.backend.service.impl;

import com.backend.model.dto.CashbackProgressItemResponse;
import com.backend.model.dto.ProgressTotalsResponse;
import com.backend.model.dto.SpendEventResponse;
import com.backend.model.dto.SpendRequest;
import com.backend.model.dto.SpendResponse;
import com.backend.model.entity.AuditEvent;
import com.backend.model.entity.Cashback;
import com.backend.model.entity.CashbackBudget;
import com.backend.model.entity.CashbackSpendEvent;
import com.backend.model.entity.CashbackStats;
import com.backend.model.entity.ClientCashbackProgress;
import com.backend.model.entity.ClientCashbackSelection;
import com.backend.model.entity.ClientTotalProgress;
import com.backend.model.entity.User;
import com.backend.model.enums.AuditEntityType;
import com.backend.model.enums.BudgetState;
import com.backend.model.enums.SelectionState;
import com.backend.repository.AuditEventRepository;
import com.backend.repository.CashbackBudgetRepository;
import com.backend.repository.CashbackRepository;
import com.backend.repository.CashbackSpendEventRepository;
import com.backend.repository.CashbackStatsRepository;
import com.backend.repository.ClientCashbackProgressRepository;
import com.backend.repository.ClientCashbackSelectionRepository;
import com.backend.repository.ClientTotalProgressRepository;
import com.backend.service.interfaces.SpendService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SpendServiceImpl implements SpendService {
    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

    private final CashbackRepository cashbackRepository;
    private final CashbackBudgetRepository cashbackBudgetRepository;
    private final CashbackSpendEventRepository spendEventRepository;
    private final ClientCashbackSelectionRepository selectionRepository;
    private final ClientCashbackProgressRepository cashbackProgressRepository;
    private final ClientTotalProgressRepository totalProgressRepository;
    private final CashbackStatsRepository cashbackStatsRepository;
    private final ClientIdentityService clientIdentityService;
    private final AuditEventRepository auditEventRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public SpendResponse spendInCashback(UUID clientId, UUID cashbackId, String idempotencyKey, SpendRequest request) {
        CashbackSpendEvent duplicate = spendEventRepository.findByIdempotencyKey(idempotencyKey).orElse(null);
        if (duplicate != null) {
            if (!duplicate.getUser().getId().equals(clientId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Idempotency key already used by another client");
            }
            return buildSpendResponse(duplicate, clientId);
        }

        User user = clientIdentityService.resolveClient(clientId);
        Cashback cashback = cashbackRepository.findById(cashbackId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cashback not found"));

        ClientCashbackSelection selection = selectionRepository
                .findByUser_IdAndCashback_CashbackIdAndPeriod(user.getId(), cashbackId, request.getPeriod())
                .filter(item -> item.getState() == SelectionState.SELECTED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Cashback is not selected for this client and period"));

        BigDecimal amountSpent = scaleMoney(request.getAmountSpent());
        BigDecimal cashbackSaved = amountSpent
                .multiply(selection.getSelectedCashbackPercent())
                .divide(HUNDRED, 2, RoundingMode.HALF_UP);

        CashbackBudget budget = cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(cashbackId, request.getPeriod()).orElse(null);
        if (budget != null && Boolean.TRUE.equals(budget.getHardCap()) && budget.getBudgetAvailable().compareTo(cashbackSaved) < 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cashback budget exhausted");
        }

        CashbackSpendEvent spendEvent = new CashbackSpendEvent();
        spendEvent.setUser(user);
        spendEvent.setCashback(cashback);
        spendEvent.setPeriod(request.getPeriod());
        spendEvent.setAmountSpent(amountSpent);
        spendEvent.setCashbackPercentApplied(selection.getSelectedCashbackPercent());
        spendEvent.setCashbackSaved(cashbackSaved);
        spendEvent.setIdempotencyKey(idempotencyKey);
        spendEvent.setSpentAt(LocalDateTime.now());
        spendEvent = spendEventRepository.save(spendEvent);

        ClientCashbackProgress cashbackProgress = cashbackProgressRepository
                .findByUser_IdAndCashback_CashbackIdAndPeriod(user.getId(), cashbackId, request.getPeriod())
                .orElseGet(() -> newCashbackProgress(user, cashback, request.getPeriod()));
        cashbackProgress.setTotalSpent(scaleMoney(cashbackProgress.getTotalSpent().add(amountSpent)));
        cashbackProgress.setTotalSaved(scaleMoney(cashbackProgress.getTotalSaved().add(cashbackSaved)));
        cashbackProgress.setSpendOperations(cashbackProgress.getSpendOperations() + 1);
        cashbackProgress.setUpdatedAt(LocalDateTime.now());
        cashbackProgress = cashbackProgressRepository.save(cashbackProgress);

        ClientTotalProgress totalProgress = totalProgressRepository.findByUser_IdAndPeriod(user.getId(), request.getPeriod())
                .orElseGet(() -> newTotalProgress(user, request.getPeriod()));
        totalProgress.setTotalSpent(scaleMoney(totalProgress.getTotalSpent().add(amountSpent)));
        totalProgress.setTotalSaved(scaleMoney(totalProgress.getTotalSaved().add(cashbackSaved)));
        totalProgress.setSpendOperations(totalProgress.getSpendOperations() + 1);
        totalProgress.setUpdatedAt(LocalDateTime.now());
        totalProgress = totalProgressRepository.save(totalProgress);

        CashbackStats stats = cashbackStatsRepository.findByCashbackAndPeriod(cashback, request.getPeriod())
                .orElseGet(() -> newStats(cashback, request.getPeriod()));
        stats.setSpendOperations(stats.getSpendOperations() + 1);
        stats.setGmvFact(scaleMoney(stats.getGmvFact().add(amountSpent)));
        stats.setCashbackFact(scaleMoney(stats.getCashbackFact().add(cashbackSaved)));
        stats.setCostRateFact(calculateCostRate(stats.getCashbackFact(), stats.getGmvFact()));
        stats.setUpdatedAt(LocalDateTime.now());
        cashbackStatsRepository.save(stats);

        if (budget != null) {
            budget.setBudgetSpent(scaleMoney(budget.getBudgetSpent().add(cashbackSaved)));
            budget.setBudgetAvailable(scaleMoney(budget.getBudgetLimit().subtract(budget.getBudgetReserved()).subtract(budget.getBudgetSpent())).max(ZERO));
            budget.setBudgetState(resolveBudgetState(budget));
            budget.setUpdatedAt(LocalDateTime.now());
            cashbackBudgetRepository.save(budget);
        }

        saveAuditSpendEvent(spendEvent);

        return SpendResponse.builder()
                .event(toEventResponse(spendEvent, clientId))
                .cashbackProgress(toCashbackProgressResponse(cashbackProgress, cashback))
                .totals(toTotalsResponse(totalProgress))
                .build();
    }

    private SpendResponse buildSpendResponse(CashbackSpendEvent spendEvent, UUID clientId) {
        ClientCashbackProgress progress = cashbackProgressRepository
                .findByUser_IdAndCashback_CashbackIdAndPeriod(
                        spendEvent.getUser().getId(),
                        spendEvent.getCashback().getCashbackId(),
                        spendEvent.getPeriod()
                )
                .orElseGet(() -> newCashbackProgress(spendEvent.getUser(), spendEvent.getCashback(), spendEvent.getPeriod()));
        ClientTotalProgress total = totalProgressRepository
                .findByUser_IdAndPeriod(spendEvent.getUser().getId(), spendEvent.getPeriod())
                .orElseGet(() -> newTotalProgress(spendEvent.getUser(), spendEvent.getPeriod()));

        return SpendResponse.builder()
                .event(toEventResponse(spendEvent, clientId))
                .cashbackProgress(toCashbackProgressResponse(progress, spendEvent.getCashback()))
                .totals(toTotalsResponse(total))
                .build();
    }

    private SpendEventResponse toEventResponse(CashbackSpendEvent event, UUID clientId) {
        return SpendEventResponse.builder()
                .spendEventId(event.getSpendEventId())
                .clientId(clientId)
                .cashbackId(event.getCashback().getCashbackId())
                .period(event.getPeriod())
                .amountSpent(event.getAmountSpent())
                .cashbackPercentApplied(event.getCashbackPercentApplied())
                .cashbackSaved(event.getCashbackSaved())
                .spentAt(event.getSpentAt())
                .build();
    }

    private CashbackProgressItemResponse toCashbackProgressResponse(ClientCashbackProgress progress, Cashback cashback) {
        return CashbackProgressItemResponse.builder()
                .cashbackId(cashback.getCashbackId())
                .name(cashback.getName())
                .totalSpent(scaleMoney(progress.getTotalSpent()))
                .totalSaved(scaleMoney(progress.getTotalSaved()))
                .spendOperations(progress.getSpendOperations())
                .build();
    }

    private ProgressTotalsResponse toTotalsResponse(ClientTotalProgress progress) {
        return ProgressTotalsResponse.builder()
                .totalSpent(scaleMoney(progress.getTotalSpent()))
                .totalSaved(scaleMoney(progress.getTotalSaved()))
                .spendOperations(progress.getSpendOperations())
                .build();
    }

    private ClientCashbackProgress newCashbackProgress(User user, Cashback cashback, String period) {
        ClientCashbackProgress progress = new ClientCashbackProgress();
        progress.setUser(user);
        progress.setCashback(cashback);
        progress.setPeriod(period);
        progress.setTotalSpent(ZERO);
        progress.setTotalSaved(ZERO);
        progress.setSpendOperations(0L);
        progress.setUpdatedAt(LocalDateTime.now());
        return progress;
    }

    private ClientTotalProgress newTotalProgress(User user, String period) {
        ClientTotalProgress progress = new ClientTotalProgress();
        progress.setUser(user);
        progress.setPeriod(period);
        progress.setTotalSpent(ZERO);
        progress.setTotalSaved(ZERO);
        progress.setSpendOperations(0L);
        progress.setUpdatedAt(LocalDateTime.now());
        return progress;
    }

    private CashbackStats newStats(Cashback cashback, String period) {
        CashbackStats stats = new CashbackStats();
        stats.setCashback(cashback);
        stats.setPeriod(period);
        stats.setImpressions(0L);
        stats.setSelections(0L);
        stats.setSelectionRate(BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
        stats.setSpendOperations(0L);
        stats.setGmvFact(ZERO);
        stats.setCashbackFact(ZERO);
        stats.setCostRateFact(BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP));
        stats.setUpdatedAt(LocalDateTime.now());
        return stats;
    }

    private BigDecimal calculateCostRate(BigDecimal cashbackFact, BigDecimal gmvFact) {
        if (gmvFact.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }
        return cashbackFact.divide(gmvFact, 4, RoundingMode.HALF_UP);
    }

    private BudgetState resolveBudgetState(CashbackBudget budget) {
        if (budget.getBudgetAvailable().compareTo(BigDecimal.ZERO) <= 0) {
            return BudgetState.EXHAUSTED;
        }
        BigDecimal lowThreshold = budget.getBudgetLimit().multiply(new BigDecimal("0.20")).setScale(2, RoundingMode.HALF_UP);
        if (budget.getBudgetAvailable().compareTo(lowThreshold) <= 0) {
            return BudgetState.LOW;
        }
        return BudgetState.AVAILABLE;
    }

    private BigDecimal scaleMoney(BigDecimal value) {
        if (value == null) {
            return ZERO;
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private void saveAuditSpendEvent(CashbackSpendEvent spendEvent) {
        AuditEvent event = new AuditEvent();
        event.setEntityType(AuditEntityType.SPEND_EVENT);
        event.setEntityId(spendEvent.getSpendEventId().toString());
        event.setAction("created");
        event.setActorId(spendEvent.getUser().getId().toString());
        event.setBeforeJson(null);
        event.setAfterJson(toJson(Map.of(
                "clientId", spendEvent.getUser().getId(),
                "cashbackId", spendEvent.getCashback().getCashbackId(),
                "period", spendEvent.getPeriod(),
                "amountSpent", spendEvent.getAmountSpent(),
                "cashbackSaved", spendEvent.getCashbackSaved()
        )));
        event.setCreatedAt(LocalDateTime.now());
        auditEventRepository.save(event);
    }

    private String toJson(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to serialize audit payload");
        }
    }
}
