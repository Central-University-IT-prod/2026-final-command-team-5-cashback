package com.backend.service.impl;

import com.backend.model.dto.CashbackBudgetResponse;
import com.backend.model.dto.CashbackBudgetUpsertRequest;
import com.backend.model.dto.CashbackCreateRequest;
import com.backend.model.dto.CashbackListResponse;
import com.backend.model.dto.CashbackPatchRequest;
import com.backend.model.dto.CashbackResponse;
import com.backend.model.dto.CashbackStatsResponse;
import com.backend.model.dto.CashbackStatusChangeRequest;
import com.backend.model.dto.CategoryMeanScoreItemResponse;
import com.backend.model.entity.AuditEvent;
import com.backend.model.entity.Cashback;
import com.backend.model.entity.CashbackBudget;
import com.backend.model.entity.CashbackPercentPrediction;
import com.backend.model.entity.CashbackStats;
import com.backend.model.enums.AuditEntityType;
import com.backend.model.enums.BudgetState;
import com.backend.model.enums.CashbackPercentSource;
import com.backend.model.enums.CashbackStatus;
import com.backend.repository.AuditEventRepository;
import com.backend.repository.CashbackBudgetRepository;
import com.backend.repository.CashbackPercentPredictionRepository;
import com.backend.repository.CashbackRepository;
import com.backend.repository.CashbackStatsRepository;
import com.backend.service.interfaces.CashbackAdminService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CashbackAdminServiceImpl implements CashbackAdminService {
    private static final BigDecimal TWENTY_PERCENT_FACTOR = new BigDecimal("0.20");
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    private static final String CATEGORY_MEAN_SCORES_RESOURCE = "ml/category_mean_scores.csv";

    private final CashbackRepository cashbackRepository;
    private final CashbackBudgetRepository cashbackBudgetRepository;
    private final CashbackStatsRepository cashbackStatsRepository;
    private final CashbackPercentPredictionRepository predictionRepository;
    private final AuditEventRepository auditEventRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public CashbackResponse createCashback(CashbackCreateRequest request) {
        validatePercentRange(request.getCashbackPercentMin(), request.getCashbackPercentMax(), request.getCashbackPercentDefault());

        Cashback cashback = new Cashback();
        cashback.setName(request.getName());
        cashback.setEngName(request.getEngName());
        cashback.setSubtitle(request.getSubtitle());
        cashback.setIconUrl(request.getIconUrl());
        cashback.setStatus(request.getStatus() != null ? request.getStatus() : CashbackStatus.DRAFT);
        cashback.setCashbackPercentMin(scaleMoney(request.getCashbackPercentMin()));
        cashback.setCashbackPercentMax(scaleMoney(request.getCashbackPercentMax()));
        cashback.setCashbackPercentDefault(scaleMoney(request.getCashbackPercentDefault()));
        cashback.setCashbackPercentSource(request.getCashbackPercentSource() != null ? request.getCashbackPercentSource() : CashbackPercentSource.MANUAL);
        cashback.setPeriod(request.getPeriod());
        cashback.setCreatedAt(LocalDateTime.now());
        cashback.setUpdatedAt(LocalDateTime.now());

        if (request.getCashbackPercentPredictionId() != null) {
            CashbackPercentPrediction prediction = predictionRepository.findById(request.getCashbackPercentPredictionId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prediction not found"));
            cashback.setCashbackPercentModelVersion(prediction.getModelVersion());
        }

        cashback = cashbackRepository.save(cashback);

        CashbackBudget budget = upsertBudgetInternal(cashback, request.getBudget());
        ensureStats(cashback, request.getPeriod());

        saveAuditEvent(
                AuditEntityType.CASHBACK,
                cashback.getCashbackId().toString(),
                "created",
                null,
                Map.of("cashbackId", cashback.getCashbackId(), "name", cashback.getName())
        );
        saveAuditEvent(
                AuditEntityType.CASHBACK_BUDGET,
                budget.getCashbackBudgetId().toString(),
                "upserted",
                null,
                Map.of("cashbackId", cashback.getCashbackId(), "period", budget.getPeriod(), "budgetLimit", budget.getBudgetLimit())
        );

        return toCashbackResponse(cashback, budget);
    }

    @Override
    @Transactional(readOnly = true)
    public CashbackListResponse listCashbacks(String period, CashbackStatus status) {
        List<Cashback> cashbacks;
        if (period == null && status == null) {
            cashbacks = cashbackRepository.findAll();
        } else if (period == null) {
            cashbacks = cashbackRepository.findByStatus(status);
        } else if (status == null) {
            cashbacks = cashbackRepository.findByPeriod(period);
        } else {
            cashbacks = cashbackRepository.findByPeriodAndStatus(period, status);
        }

        List<CashbackResponse> items = cashbacks.stream()
                .map(cashback -> toCashbackResponse(cashback, findBudget(cashback.getCashbackId(), cashback.getPeriod())))
                .toList();

        return CashbackListResponse.builder()
                .items(items)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public CashbackResponse getCashback(UUID cashbackId) {
        Cashback cashback = getCashbackOrThrow(cashbackId);
        return toCashbackResponse(cashback, findBudget(cashbackId, cashback.getPeriod()));
    }

    @Override
    @Transactional
    public CashbackResponse updateCashback(UUID cashbackId, CashbackPatchRequest request) {
        Cashback cashback = getCashbackOrThrow(cashbackId);
        Map<String, Object> before = cashbackSnapshot(cashback);

        if (request.getName() != null) {
            cashback.setName(request.getName());
        }
        if (request.getEngName() != null) {
            cashback.setEngName(request.getEngName());
        }
        if (request.getSubtitle() != null) {
            cashback.setSubtitle(request.getSubtitle());
        }
        if (request.getIconUrl() != null) {
            cashback.setIconUrl(request.getIconUrl());
        }
        if (request.getCashbackPercentMin() != null) {
            cashback.setCashbackPercentMin(scaleMoney(request.getCashbackPercentMin()));
        }
        if (request.getCashbackPercentMax() != null) {
            cashback.setCashbackPercentMax(scaleMoney(request.getCashbackPercentMax()));
        }
        if (request.getCashbackPercentDefault() != null) {
            cashback.setCashbackPercentDefault(scaleMoney(request.getCashbackPercentDefault()));
        }
        if (request.getCashbackPercentSource() != null) {
            cashback.setCashbackPercentSource(request.getCashbackPercentSource());
        }
        if (request.getStatus() != null) {
            cashback.setStatus(request.getStatus());
        }

        if (request.getCashbackPercentPredictionId() != null) {
            CashbackPercentPrediction prediction = predictionRepository.findById(request.getCashbackPercentPredictionId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prediction not found"));
            cashback.setCashbackPercentModelVersion(prediction.getModelVersion());
        }

        validatePercentRange(cashback.getCashbackPercentMin(), cashback.getCashbackPercentMax(), cashback.getCashbackPercentDefault());
        cashback.setUpdatedAt(LocalDateTime.now());
        cashback = cashbackRepository.save(cashback);

        saveAuditEvent(
                AuditEntityType.CASHBACK,
                cashback.getCashbackId().toString(),
                "updated",
                before,
                cashbackSnapshot(cashback)
        );

        return toCashbackResponse(cashback, findBudget(cashbackId, cashback.getPeriod()));
    }

    @Override
    @Transactional
    public CashbackResponse changeCashbackStatus(UUID cashbackId, CashbackStatusChangeRequest request) {
        Cashback cashback = getCashbackOrThrow(cashbackId);
        CashbackStatus oldStatus = cashback.getStatus();

        cashback.setStatus(request.getStatus());
        cashback.setUpdatedAt(LocalDateTime.now());
        cashback = cashbackRepository.save(cashback);

        saveAuditEvent(
                AuditEntityType.CASHBACK,
                cashback.getCashbackId().toString(),
                "status_changed",
                Map.of("status", oldStatus, "reason", request.getReason()),
                Map.of("status", cashback.getStatus(), "reason", request.getReason())
        );

        return toCashbackResponse(cashback, findBudget(cashbackId, cashback.getPeriod()));
    }

    @Override
    @Transactional
    public CashbackBudgetResponse upsertCashbackBudget(UUID cashbackId, CashbackBudgetUpsertRequest request) {
        Cashback cashback = getCashbackOrThrow(cashbackId);
        CashbackBudget budget = upsertBudgetInternal(cashback, request);
        saveAuditEvent(
                AuditEntityType.CASHBACK_BUDGET,
                budget.getCashbackBudgetId().toString(),
                "upserted",
                null,
                Map.of("cashbackId", cashbackId, "period", budget.getPeriod(), "budgetLimit", budget.getBudgetLimit())
        );
        return toBudgetResponse(budget);
    }

    @Override
    @Transactional(readOnly = true)
    public CashbackStatsResponse getCashbackStats(UUID cashbackId, String period) {
        Cashback cashback = getCashbackOrThrow(cashbackId);
        String resolvedPeriod = period == null ? cashback.getPeriod() : period;
        CashbackStats stats = cashbackStatsRepository.findByCashbackAndPeriod(cashback, resolvedPeriod)
                .orElseGet(() -> defaultStats(cashback, resolvedPeriod));
        return toStatsResponse(stats);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryMeanScoreItemResponse> getCategoryMeanScores() {
        List<String> lines = readCategoryMeanScoresLines();
        Map<String, UUID> cashbackIdByCategory = buildCashbackIdByCategoryMap();
        return lines.stream()
                .skip(1)
                .filter(line -> line != null && !line.isBlank())
                .map(line -> parseCategoryMeanScore(line, cashbackIdByCategory))
                .toList();
    }

    private CashbackBudget upsertBudgetInternal(Cashback cashback, CashbackBudgetUpsertRequest request) {
        CashbackBudget budget = cashbackBudgetRepository.findByCashbackAndPeriod(cashback, request.getPeriod())
                .orElseGet(() -> {
                    CashbackBudget newBudget = new CashbackBudget();
                    newBudget.setCashback(cashback);
                    newBudget.setPeriod(request.getPeriod());
                    newBudget.setBudgetReserved(ZERO);
                    newBudget.setBudgetSpent(ZERO);
                    return newBudget;
                });

        budget.setBudgetLimit(scaleMoney(request.getBudgetLimit()));
        budget.setHardCap(request.getHardCap() == null ? Boolean.TRUE : request.getHardCap());
        budget.setBudgetAvailable(calculateAvailable(budget.getBudgetLimit(), budget.getBudgetReserved(), budget.getBudgetSpent()));
        budget.setBudgetState(resolveBudgetState(budget.getBudgetLimit(), budget.getBudgetAvailable()));
        budget.setUpdatedAt(LocalDateTime.now());
        return cashbackBudgetRepository.save(budget);
    }

    private Cashback getCashbackOrThrow(UUID cashbackId) {
        return cashbackRepository.findById(cashbackId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cashback not found"));
    }

    private CategoryMeanScoreItemResponse parseCategoryMeanScore(String line, Map<String, UUID> cashbackIdByCategory) {
        String[] parts = line.split(",", 2);
        if (parts.length != 2) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Invalid CSV format in category_mean_scores.csv");
        }

        String catName = sanitizeCategoryName(parts[0]);
        BigDecimal meanScore;
        try {
            meanScore = new BigDecimal(parts[1].trim());
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Invalid mean_score value in category_mean_scores.csv");
        }

        return CategoryMeanScoreItemResponse.builder()
                .cashbackId(cashbackIdByCategory.get(normalizeCategoryName(catName)))
                .catName(catName)
                .meanScore(meanScore)
                .build();
    }

    private Map<String, UUID> buildCashbackIdByCategoryMap() {
        List<Cashback> cashbacks = cashbackRepository.findAll().stream()
                .sorted(
                        Comparator.comparing(Cashback::getUpdatedAt, Comparator.nullsLast(Comparator.reverseOrder()))
                                .thenComparing(Cashback::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder()))
                                .thenComparing(cashback -> cashback.getCashbackId().toString())
                )
                .toList();

        Map<String, UUID> result = new LinkedHashMap<>();
        for (Cashback cashback : cashbacks) {
            putCategoryIfAbsent(result, cashback.getName(), cashback.getCashbackId());
            putCategoryIfAbsent(result, cashback.getModelCategory(), cashback.getCashbackId());
        }
        return result;
    }

    private void putCategoryIfAbsent(Map<String, UUID> map, String category, UUID cashbackId) {
        String normalizedCategory = normalizeCategoryName(category);
        if (normalizedCategory.isEmpty()) {
            return;
        }
        map.putIfAbsent(normalizedCategory, cashbackId);
    }

    private String sanitizeCategoryName(String category) {
        if (category == null) {
            return "";
        }
        return category.replace('\u00A0', ' ').trim();
    }

    private String normalizeCategoryName(String category) {
        return sanitizeCategoryName(category)
                .replaceAll("\\s+", " ")
                .toLowerCase();
    }

    private List<String> readCategoryMeanScoresLines() {
        ClassPathResource resource = new ClassPathResource(CATEGORY_MEAN_SCORES_RESOURCE);
        if (!resource.exists()) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "category_mean_scores.csv not found in classpath");
        }
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(resource.getInputStream(), StandardCharsets.UTF_8))) {
            return reader.lines().toList();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to read category_mean_scores.csv from classpath");
        }
    }

    private CashbackBudget findBudget(UUID cashbackId, String period) {
        return cashbackBudgetRepository.findByCashback_CashbackIdAndPeriod(cashbackId, period).orElse(null);
    }

    private void ensureStats(Cashback cashback, String period) {
        cashbackStatsRepository.findByCashbackAndPeriod(cashback, period).orElseGet(() -> cashbackStatsRepository.save(defaultStats(cashback, period)));
    }

    private CashbackStats defaultStats(Cashback cashback, String period) {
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

    private void validatePercentRange(BigDecimal min, BigDecimal max, BigDecimal defaultValue) {
        if (min.compareTo(max) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "cashbackPercentMin must be <= cashbackPercentMax");
        }
        if (defaultValue.compareTo(min) < 0 || defaultValue.compareTo(max) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "cashbackPercentDefault must be within min/max");
        }
    }

    private CashbackResponse toCashbackResponse(Cashback cashback, CashbackBudget budget) {
        return CashbackResponse.builder()
                .cashbackId(cashback.getCashbackId())
                .name(cashback.getName())
                .engName(cashback.getEngName())
                .subtitle(cashback.getSubtitle())
                .iconUrl(cashback.getIconUrl())
                .status(cashback.getStatus())
                .cashbackPercentMin(cashback.getCashbackPercentMin())
                .cashbackPercentMax(cashback.getCashbackPercentMax())
                .cashbackPercentDefault(cashback.getCashbackPercentDefault())
                .cashbackPercentSource(cashback.getCashbackPercentSource())
                .cashbackPercentModelVersion(cashback.getCashbackPercentModelVersion())
                .period(cashback.getPeriod())
                .budget(toBudgetResponse(budget))
                .createdAt(cashback.getCreatedAt())
                .updatedAt(cashback.getUpdatedAt())
                .build();
    }

    private CashbackBudgetResponse toBudgetResponse(CashbackBudget budget) {
        if (budget == null) {
            return null;
        }
        return CashbackBudgetResponse.builder()
                .period(budget.getPeriod())
                .budgetLimit(scaleMoney(budget.getBudgetLimit()))
                .budgetReserved(scaleMoney(budget.getBudgetReserved()))
                .budgetSpent(scaleMoney(budget.getBudgetSpent()))
                .budgetAvailable(scaleMoney(budget.getBudgetAvailable()))
                .hardCap(budget.getHardCap())
                .budgetState(budget.getBudgetState())
                .build();
    }

    private CashbackStatsResponse toStatsResponse(CashbackStats stats) {
        return CashbackStatsResponse.builder()
                .period(stats.getPeriod())
                .impressions(stats.getImpressions())
                .selections(stats.getSelections())
                .selectionRate(stats.getSelectionRate())
                .spendOperations(stats.getSpendOperations())
                .gmvFact(stats.getGmvFact())
                .cashbackFact(stats.getCashbackFact())
                .costRateFact(stats.getCostRateFact())
                .build();
    }

    private BigDecimal calculateAvailable(BigDecimal limit, BigDecimal reserved, BigDecimal spent) {
        BigDecimal available = scaleMoney(limit).subtract(scaleMoney(reserved)).subtract(scaleMoney(spent));
        return available.max(ZERO);
    }

    private BudgetState resolveBudgetState(BigDecimal limit, BigDecimal available) {
        if (available.compareTo(BigDecimal.ZERO) <= 0) {
            return BudgetState.EXHAUSTED;
        }
        BigDecimal lowThreshold = scaleMoney(limit).multiply(TWENTY_PERCENT_FACTOR).setScale(2, RoundingMode.HALF_UP);
        if (available.compareTo(lowThreshold) <= 0) {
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

    private Map<String, Object> cashbackSnapshot(Cashback cashback) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("cashbackId", cashback.getCashbackId());
        payload.put("name", cashback.getName());
        payload.put("engName", cashback.getEngName());
        payload.put("status", cashback.getStatus());
        payload.put("period", cashback.getPeriod());
        payload.put("cashbackPercentMin", cashback.getCashbackPercentMin());
        payload.put("cashbackPercentMax", cashback.getCashbackPercentMax());
        payload.put("cashbackPercentDefault", cashback.getCashbackPercentDefault());
        return payload;
    }

    private void saveAuditEvent(AuditEntityType entityType, String entityId, String action, Object before, Object after) {
        AuditEvent event = new AuditEvent();
        event.setEntityType(entityType);
        event.setEntityId(entityId);
        event.setAction(action);
        event.setActorId("system");
        event.setBeforeJson(toJson(before));
        event.setAfterJson(toJson(after));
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
