package com.backend.service.impl;

import com.backend.model.dto.CategoryFeatureImportance;
import com.backend.model.dto.ClientCashbackSelectionResponse;
import com.backend.model.dto.ModelCashbackPrediction;
import com.backend.model.dto.ModelRecommendationRequest;
import com.backend.model.dto.ModelRecommendationResponse;
import com.backend.model.dto.PersonalizedCashbackItemResponse;
import com.backend.model.dto.PersonalizedCashbacksResponse;
import com.backend.model.dto.ScoredCategoryItem;
import com.backend.model.dto.SelectCashbacksRequest;
import com.backend.model.dto.SelectionResponse;
import com.backend.model.entity.AuditEvent;
import com.backend.model.entity.Cashback;
import com.backend.model.entity.CashbackBudget;
import com.backend.model.entity.CashbackStats;
import com.backend.model.entity.ClientCashbackSelection;
import com.backend.model.entity.User;
import com.backend.model.enums.AuditEntityType;
import com.backend.model.enums.BudgetState;
import com.backend.model.enums.CashbackStatus;
import com.backend.model.enums.SelectionState;
import com.backend.model.enums.UserRole;
import com.backend.repository.AuditEventRepository;
import com.backend.repository.CashbackBudgetRepository;
import com.backend.repository.CashbackRepository;
import com.backend.repository.CashbackStatsRepository;
import com.backend.repository.ClientCashbackSelectionRepository;
import com.backend.repository.UserRepository;
import com.backend.service.interfaces.CashbackClientService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class CashbackClientServiceImpl implements CashbackClientService {
    private static final int TOP_K = 5;
    private static final int SELECTION_LIMIT = 3;
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

    private final CashbackRepository cashbackRepository;
    private final CashbackBudgetRepository cashbackBudgetRepository;
    private final CashbackStatsRepository cashbackStatsRepository;
    private final ClientCashbackSelectionRepository selectionRepository;
    private final ClientIdentityService clientIdentityService;
    private final RecommendationSessionStore recommendationSessionStore;
    private final AuditEventRepository auditEventRepository;
    private final ObjectMapper objectMapper;
    private final ModelServiceClient modelServiceClient;
    private final UserRepository userRepository;

    @Override
    @Transactional
    public PersonalizedCashbacksResponse getCashbacks(UUID clientId, String period) {
        List<Cashback> activeCashbacks = cashbackRepository.findByPeriodAndStatus(period, CashbackStatus.ACTIVE);
        long userCount = resolveClientCountForBudget();

        List<Cashback> available = new ArrayList<>();
        Map<UUID, BudgetState> budgetStateMap = new HashMap<>();
        Map<UUID, BigDecimal> budgetPerClientMap = new HashMap<>();
        for (Cashback cashback : activeCashbacks) {
            CashbackBudget budget = cashbackBudgetRepository
                    .findByCashback_CashbackIdAndPeriod(cashback.getCashbackId(), period).orElse(null);
            BudgetState state = budget == null ? BudgetState.AVAILABLE : budget.getBudgetState();
            if (state != BudgetState.EXHAUSTED) {
                available.add(cashback);
                budgetStateMap.put(cashback.getCashbackId(), state);
                if (budget != null) {
                    BigDecimal perClientBudget = budget.getBudgetAvailable()
                            .divide(BigDecimal.valueOf(userCount), 2, RoundingMode.HALF_UP)
                            .max(ZERO);
                    budgetPerClientMap.put(cashback.getCashbackId(), perClientBudget);
                }
            }
        }

        User user = clientIdentityService.resolveClient(clientId);
        ModelRankingResult rankingResult = rankWithModel(user, available, period, budgetPerClientMap);

        List<PersonalizedCashbackItemResponse> items = new ArrayList<>();
        List<RecommendationSessionStore.RecommendationItem> snapshotItems = new ArrayList<>();

        for (Cashback cashback : rankingResult.cashbacks()) {
            if (items.size() == TOP_K) {
                break;
            }
            BudgetState budgetState = budgetStateMap.get(cashback.getCashbackId());
            int rank = items.size() + 1;
            BigDecimal percent = cashback.getCashbackPercentDefault();
            BigDecimal predictedUserSpend = Optional.ofNullable(rankingResult.predictedSpendByCategory().get(categoryOf(cashback)))
                    .orElse(ZERO);

            items.add(PersonalizedCashbackItemResponse.builder()
                    .cashbackId(cashback.getCashbackId())
                    .name(cashback.getName())
                    .engName(cashback.getEngName())
                    .subtitle(cashback.getSubtitle())
                    .iconUrl(cashback.getIconUrl())
                    .predictedCashbackPercent(percent)
                    .predictedUserSpend(predictedUserSpend)
                    .rank(rank)
                    .budgetState(budgetState)
                    .build());

            snapshotItems.add(RecommendationSessionStore.RecommendationItem.builder()
                    .cashbackId(cashback.getCashbackId())
                    .rank(rank)
                    .predictedCashbackPercent(percent)
                    .build());

            incrementImpressions(cashback, period);
        }

        if (items.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No available cashback offers");
        }

        UUID recommendationSessionId = UUID.randomUUID();
        recommendationSessionStore.save(RecommendationSessionStore.RecommendationSnapshot.builder()
                .recommendationSessionId(recommendationSessionId)
                .clientId(clientId)
                .period(period)
                .items(snapshotItems)
                .build());

        return PersonalizedCashbacksResponse.builder()
                .clientId(clientId)
                .period(period)
                .recommendationSessionId(recommendationSessionId)
                .modelVersion(rankingResult.modelVersion())
                .dataSnapshot(rankingResult.dataSnapshot())
                .topK(TOP_K)
                .selectionLimit(SELECTION_LIMIT)
                .items(items)
                .allCandidates(rankingResult.allCandidates())
                .perCategoryFeatureImportance(rankingResult.perCategoryFeatureImportance())
                .build();
    }

    private record ModelRankingResult(
            List<Cashback> cashbacks,
            String modelVersion,
            String dataSnapshot,
            Map<String, BigDecimal> predictedSpendByCategory,
            List<ScoredCategoryItem> allCandidates,
            List<CategoryFeatureImportance> perCategoryFeatureImportance
    ) {}

    private ModelRankingResult rankWithModel(
            User user,
            List<Cashback> cashbacks,
            String period,
            Map<UUID, BigDecimal> budgetPerClientMap
    ) {
        if (cashbacks.isEmpty()) {
            log.debug("Recommendations: no available cashbacks, using stub");
            return new ModelRankingResult(cashbacks, "stub-random-v1", null, Map.of(), null, null);
        }
        if (user.getPartyRk() == null) {
            log.warn("Recommendations: user {} has no party_rk, using stub (set party_rk in DB or run DataInitializer)", user.getId());
            List<Cashback> shuffled = new ArrayList<>(cashbacks);
            Collections.shuffle(shuffled);
            return new ModelRankingResult(shuffled, "stub-random-v1", null, Map.of(), null, null);
        }

        String month = period + "-01";
        List<Map<String, Object>> pairs = cashbacks.stream()
                .map(c -> {
                    Map<String, Object> pair = new HashMap<>();
                    pair.put("party_rk", user.getPartyRk());
                    pair.put("hcb_month", month);
                    pair.put("loyalty_cashback_category_nm", categoryOf(c));
                    pair.put("cb_percent", c.getCashbackPercentDefault().doubleValue());
                    BigDecimal budgetPerClient = budgetPerClientMap.get(c.getCashbackId());
                    if (budgetPerClient != null) {
                        pair.put("budget_per_client", budgetPerClient.doubleValue());
                    }
                    return pair;
                })
                .collect(Collectors.toList());

        ModelRecommendationRequest request = ModelRecommendationRequest.builder()
                .pairs(pairs)
                .topK(TOP_K)
                .clientId(user.getPartyRk())
                .month(month)
                .build();

        log.debug("Recommendations: calling ML for clientId={} partyRk={}", user.getId(), user.getPartyRk());
        Optional<ModelRecommendationResponse> responseOpt = modelServiceClient.getRecommendations(request);
        if (responseOpt.isEmpty() || responseOpt.get().getPredictions() == null
                || responseOpt.get().getPredictions().isEmpty()) {
            log.warn("Recommendations: ML returned no predictions (service error or empty response), using stub for user {}", user.getId());
            List<Cashback> shuffled = new ArrayList<>(cashbacks);
            Collections.shuffle(shuffled);
            return new ModelRankingResult(shuffled, "stub-random-v1", null, Map.of(), null, null);
        }

        ModelRecommendationResponse response = responseOpt.get();
        Map<String, Double> scoreByCategory = response.getPredictions().stream()
                .collect(Collectors.toMap(
                        ModelCashbackPrediction::getCategory,
                        ModelCashbackPrediction::getScore,
                        (a, b) -> a
                ));
        Map<String, BigDecimal> predictedSpendByCategory = response.getPredictions().stream()
                .filter(p -> p.getPredictedExpectedCashback() != null)
                .collect(Collectors.toMap(
                        ModelCashbackPrediction::getCategory,
                        p -> BigDecimal.valueOf(p.getPredictedExpectedCashback()).setScale(2, RoundingMode.HALF_UP),
                        (a, b) -> a
                ));

        List<Cashback> sorted = new ArrayList<>(cashbacks);
        sorted.sort((a, b) -> Double.compare(
                scoreByCategory.getOrDefault(categoryOf(b), 0.0),
                scoreByCategory.getOrDefault(categoryOf(a), 0.0)
        ));

        List<CategoryFeatureImportance> perCategoryFeatureImportance = (response.getPerCategoryFeatureImportance() != null && !response.getPerCategoryFeatureImportance().isEmpty())
                ? response.getPerCategoryFeatureImportance()
                : null;

        String modelVersion = response.getModelVersion() != null ? response.getModelVersion() : "model-v1";
        return new ModelRankingResult(
                sorted,
                modelVersion,
                response.getDataSnapshot(),
                predictedSpendByCategory,
                response.getItems(),
                perCategoryFeatureImportance
        );
    }

    private String categoryOf(Cashback cashback) {
        return cashback.getModelCategory() != null ? cashback.getModelCategory() : cashback.getName();
    }

    private long resolveClientCountForBudget() {
        long count = userRepository.countByRoleAndPartyRkIsNotNull(UserRole.USER);
        if (count <= 0) {
            count = userRepository.countByRole(UserRole.USER);
        }
        return Math.max(count, 1L);
    }

    @Override
    @Transactional
    public SelectionResponse selectCashbacks(UUID clientId, String idempotencyKey, SelectCashbacksRequest request) {
        ClientCashbackSelection existingByIdempotency = selectionRepository.findByIdempotencyKey(idempotencyKey).orElse(null);
        if (existingByIdempotency != null) {
            if (!existingByIdempotency.getUser().getId().equals(clientId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Idempotency key already used by another client");
            }
            return buildSelectionResponse(
                    existingByIdempotency.getUser(),
                    clientId,
                    request.getPeriod(),
                    existingByIdempotency.getRecommendationSessionId()
            );
        }

        RecommendationSessionStore.RecommendationSnapshot snapshot = recommendationSessionStore.get(request.getRecommendationSessionId());
        if (snapshot == null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Recommendation session not found. Call GET /api/v1/cashbacks before selection"
            );
        }
        if (!snapshot.getClientId().equals(clientId) || !snapshot.getPeriod().equals(request.getPeriod())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Selection must use recommendation session for current client and period");
        }

        Set<UUID> uniqueCashbackIds = new HashSet<>(request.getCashbackIds());
        if (uniqueCashbackIds.size() != request.getCashbackIds().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "cashbackIds must be unique");
        }
        if (request.getCashbackIds().size() > SELECTION_LIMIT) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selection limit is 3");
        }

        Map<UUID, RecommendationSessionStore.RecommendationItem> recommendationMap = snapshot.getItems().stream()
                .collect(Collectors.toMap(RecommendationSessionStore.RecommendationItem::getCashbackId, Function.identity()));
        for (UUID cashbackId : request.getCashbackIds()) {
            if (!recommendationMap.containsKey(cashbackId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cashback is not present in recommendation session");
            }
        }

        User user = clientIdentityService.resolveClient(clientId);
        List<ClientCashbackSelection> existingSelections = selectionRepository.findByUser_IdAndPeriodAndState(user.getId(), request.getPeriod(), SelectionState.SELECTED);
        Set<UUID> selectedNow = new HashSet<>(request.getCashbackIds());
        for (ClientCashbackSelection existing : existingSelections) {
            if (!selectedNow.contains(existing.getCashback().getCashbackId())) {
                existing.setState(SelectionState.REMOVED);
                selectionRepository.save(existing);
            }
        }

        for (int i = 0; i < request.getCashbackIds().size(); i++) {
            UUID cashbackId = request.getCashbackIds().get(i);
            Cashback cashback = cashbackRepository.findById(cashbackId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cashback not found"));
            RecommendationSessionStore.RecommendationItem recommendationItem = recommendationMap.get(cashbackId);

            ClientCashbackSelection selection = selectionRepository.findByUser_IdAndCashback_CashbackIdAndPeriod(user.getId(), cashbackId, request.getPeriod())
                    .orElseGet(ClientCashbackSelection::new);
            selection.setUser(user);
            selection.setCashback(cashback);
            selection.setPeriod(request.getPeriod());
            selection.setRecommendationSessionId(request.getRecommendationSessionId());
            selection.setSourceRank(recommendationItem.getRank());
            selection.setSelectedCashbackPercent(recommendationItem.getPredictedCashbackPercent());
            selection.setState(SelectionState.SELECTED);
            selection.setSelectedAt(LocalDateTime.now());
            selection.setIdempotencyKey(i == 0 ? idempotencyKey : buildChildIdempotencyKey(idempotencyKey, i));
            selectionRepository.save(selection);

            incrementSelections(cashback, request.getPeriod());
            saveAuditSelectionEvent(selection, "selected");
        }

        return buildSelectionResponse(user, clientId, request.getPeriod(), request.getRecommendationSessionId());
    }

    @Override
    @Transactional(readOnly = true)
    public SelectionResponse getSelectedCashbacks(UUID clientId, String period) {
        User user = clientIdentityService.resolveClient(clientId);
        List<ClientCashbackSelection> selected = selectionRepository.findByUser_IdAndPeriodAndState(user.getId(), period, SelectionState.SELECTED);
        UUID recommendationSessionId = selected.isEmpty() ? null : selected.get(0).getRecommendationSessionId();
        return SelectionResponse.builder()
                .clientId(clientId)
                .period(period)
                .recommendationSessionId(recommendationSessionId)
                .selectionLimit(SELECTION_LIMIT)
                .items(selected.stream().map(selection -> toSelectionResponse(selection, clientId)).toList())
                .build();
    }

    private SelectionResponse buildSelectionResponse(User user, UUID clientId, String period, UUID recommendationSessionId) {
        List<ClientCashbackSelection> selected = selectionRepository.findByUser_IdAndPeriodAndState(user.getId(), period, SelectionState.SELECTED);
        return SelectionResponse.builder()
                .clientId(clientId)
                .period(period)
                .recommendationSessionId(recommendationSessionId)
                .selectionLimit(SELECTION_LIMIT)
                .items(selected.stream().map(selection -> toSelectionResponse(selection, clientId)).toList())
                .build();
    }

    private ClientCashbackSelectionResponse toSelectionResponse(ClientCashbackSelection selection, UUID clientId) {
        return ClientCashbackSelectionResponse.builder()
                .selectionId(selection.getSelectionId())
                .clientId(clientId)
                .cashbackId(selection.getCashback().getCashbackId())
                .period(selection.getPeriod())
                .recommendationSessionId(selection.getRecommendationSessionId())
                .sourceRank(selection.getSourceRank())
                .selectedCashbackPercent(selection.getSelectedCashbackPercent())
                .state(selection.getState())
                .selectedAt(selection.getSelectedAt())
                .build();
    }

    private void incrementImpressions(Cashback cashback, String period) {
        CashbackStats stats = cashbackStatsRepository.findByCashbackAndPeriod(cashback, period).orElseGet(() -> newStats(cashback, period));
        stats.setImpressions(stats.getImpressions() + 1);
        stats.setSelectionRate(calculateRate(stats.getSelections(), stats.getImpressions()));
        stats.setUpdatedAt(LocalDateTime.now());
        cashbackStatsRepository.save(stats);
    }

    private void incrementSelections(Cashback cashback, String period) {
        CashbackStats stats = cashbackStatsRepository.findByCashbackAndPeriod(cashback, period).orElseGet(() -> newStats(cashback, period));
        stats.setSelections(stats.getSelections() + 1);
        stats.setSelectionRate(calculateRate(stats.getSelections(), stats.getImpressions()));
        stats.setUpdatedAt(LocalDateTime.now());
        cashbackStatsRepository.save(stats);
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

    private BigDecimal calculateRate(Long numerator, Long denominator) {
        if (denominator == null || denominator == 0L) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(numerator)
                .divide(BigDecimal.valueOf(denominator), 4, RoundingMode.HALF_UP);
    }

    private String buildChildIdempotencyKey(String base, int index) {
        String suffix = "-" + index;
        int maxBaseLength = 128 - suffix.length();
        String shortBase = base.length() > maxBaseLength ? base.substring(0, maxBaseLength) : base;
        return shortBase + suffix;
    }

    private void saveAuditSelectionEvent(ClientCashbackSelection selection, String action) {
        AuditEvent event = new AuditEvent();
        event.setEntityType(AuditEntityType.CLIENT_SELECTION);
        event.setEntityId(selection.getSelectionId().toString());
        event.setAction(action);
        event.setActorId(selection.getUser().getId().toString());
        event.setBeforeJson(null);
        event.setAfterJson(toJson(Map.of(
                "clientId", selection.getUser().getId(),
                "cashbackId", selection.getCashback().getCashbackId(),
                "period", selection.getPeriod(),
                "selectedCashbackPercent", selection.getSelectedCashbackPercent()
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
