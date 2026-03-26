package com.backend.integration;

import com.backend.model.entity.Cashback;
import com.backend.model.entity.ClientCashbackSelection;
import com.backend.model.entity.RecommendationSession;
import com.backend.model.entity.User;
import com.backend.model.enums.CashbackPercentSource;
import com.backend.model.enums.CashbackStatus;
import com.backend.model.enums.SelectionState;
import com.backend.model.enums.UserRole;
import com.backend.repository.AuditEventRepository;
import com.backend.repository.CashbackBudgetRepository;
import com.backend.repository.CashbackRepository;
import com.backend.repository.CashbackSpendEventRepository;
import com.backend.repository.CashbackStatsRepository;
import com.backend.repository.ClientCashbackProgressRepository;
import com.backend.repository.ClientCashbackSelectionRepository;
import com.backend.repository.ClientTotalProgressRepository;
import com.backend.repository.RecommendationSessionRepository;
import com.backend.repository.UserRepository;
import com.backend.service.impl.JwtService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CashbackFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CashbackRepository cashbackRepository;

    @Autowired
    private RecommendationSessionRepository recommendationSessionRepository;

    @Autowired
    private ClientCashbackSelectionRepository selectionRepository;

    @Autowired
    private CashbackSpendEventRepository spendEventRepository;

    @Autowired
    private ClientCashbackProgressRepository cashbackProgressRepository;

    @Autowired
    private ClientTotalProgressRepository totalProgressRepository;

    @Autowired
    private CashbackStatsRepository cashbackStatsRepository;

    @Autowired
    private CashbackBudgetRepository cashbackBudgetRepository;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @BeforeEach
    void cleanDb() {
        spendEventRepository.deleteAll();
        selectionRepository.deleteAll();
        cashbackProgressRepository.deleteAll();
        totalProgressRepository.deleteAll();
        cashbackStatsRepository.deleteAll();
        cashbackBudgetRepository.deleteAll();
        recommendationSessionRepository.deleteAll();
        cashbackRepository.deleteAll();
        auditEventRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void selectCashbacks_moreThanThreeIds_returns400() throws Exception {
        User user = createUser(UserRole.USER);
        String token = bearerToken(user);

        Cashback c1 = createCashback("Category 1", "2025-01");
        Cashback c2 = createCashback("Category 2", "2025-01");
        Cashback c3 = createCashback("Category 3", "2025-01");
        Cashback c4 = createCashback("Category 4", "2025-01");

        UUID recommendationSessionId = UUID.randomUUID();
        createRecommendationSession(user, "2025-01", recommendationSessionId, List.of(c1, c2, c3, c4));

        String body = """
                {
                  "period":"2025-01",
                  "recommendationSessionId":"%s",
                  "cashbackIds":[
                    "%s",
                    "%s",
                    "%s",
                    "%s"
                  ]
                }
                """.formatted(
                recommendationSessionId,
                c1.getCashbackId(),
                c2.getCashbackId(),
                c3.getCashbackId(),
                c4.getCashbackId()
        );

        mockMvc.perform(post("/api/v1/cashbacks/selection")
                        .header("Authorization", token)
                        .header("Idempotency-Key", "idem-select-12345")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    void spendWithoutSelection_returns409() throws Exception {
        User user = createUser(UserRole.USER);
        String token = bearerToken(user);
        Cashback cashback = createCashback("No Selection Category", "2025-01");

        String body = """
                {
                  "period":"2025-01",
                  "amountSpent":100.00
                }
                """;

        mockMvc.perform(post("/api/v1/cashbacks/%s/spend".formatted(cashback.getCashbackId()))
                        .header("Authorization", token)
                        .header("Idempotency-Key", "idem-spend-no-selection")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict());
    }

    @Test
    void spendSameIdempotencyKey_returnsSameEventAndSingleRow() throws Exception {
        User user = createUser(UserRole.USER);
        String token = bearerToken(user);
        Cashback cashback = createCashback("Idempotent Spend Category", "2025-01");
        createSelection(user, cashback, "2025-01");

        String body = """
                {
                  "period":"2025-01",
                  "amountSpent":250.00
                }
                """;

        MvcResult first = mockMvc.perform(post("/api/v1/cashbacks/%s/spend".formatted(cashback.getCashbackId()))
                        .header("Authorization", token)
                        .header("Idempotency-Key", "")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();

        MvcResult second = mockMvc.perform(post("/api/v1/cashbacks/%s/spend".formatted(cashback.getCashbackId()))
                        .header("Authorization", token)
                        .header("Idempotency-Key", "")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode firstJson = objectMapper.readTree(first.getResponse().getContentAsString());
        JsonNode secondJson = objectMapper.readTree(second.getResponse().getContentAsString());
        String firstEventId = firstJson.path("event").path("spendEventId").asText();
        String secondEventId = secondJson.path("event").path("spendEventId").asText();

        assertEquals(firstEventId, secondEventId);
        assertEquals(1L, spendEventRepository.count());
    }

    private User createUser(UserRole role) {
        User user = new User();
        user.setEmail("user-" + UUID.randomUUID() + "@example.com");
        user.setPassword("encoded-password");
        user.setRole(role);
        return userRepository.save(user);
    }

    private Cashback createCashback(String name, String period) {
        Cashback cashback = new Cashback();
        cashback.setName(name);
        cashback.setEngName(name);
        cashback.setStatus(CashbackStatus.ACTIVE);
        cashback.setCashbackPercentMin(new BigDecimal("1.00"));
        cashback.setCashbackPercentMax(new BigDecimal("20.00"));
        cashback.setCashbackPercentDefault(new BigDecimal("10.00"));
        cashback.setCashbackPercentSource(CashbackPercentSource.MANUAL);
        cashback.setPeriod(period);
        return cashbackRepository.save(cashback);
    }

    private void createRecommendationSession(User user, String period, UUID recommendationSessionId, List<Cashback> cashbacks) {
        RecommendationSession session = new RecommendationSession();
        session.setRecommendationSessionId(recommendationSessionId);
        session.setUser(user);
        session.setPeriod(period);
        session.setItemsJson(buildItemsJson(cashbacks));
        recommendationSessionRepository.save(session);
    }

    private String buildItemsJson(List<Cashback> cashbacks) {
        StringBuilder builder = new StringBuilder("[");
        for (int i = 0; i < cashbacks.size(); i++) {
            Cashback cashback = cashbacks.get(i);
            if (i > 0) {
                builder.append(",");
            }
            builder.append("{\"cashbackId\":\"")
                    .append(cashback.getCashbackId())
                    .append("\",\"rank\":")
                    .append(i + 1)
                    .append(",\"predictedCashbackPercent\":10.00}");
        }
        builder.append("]");
        return builder.toString();
    }

    private void createSelection(User user, Cashback cashback, String period) {
        ClientCashbackSelection selection = new ClientCashbackSelection();
        selection.setUser(user);
        selection.setCashback(cashback);
        selection.setPeriod(period);
        selection.setRecommendationSessionId(UUID.randomUUID());
        selection.setSourceRank(1);
        selection.setSelectedCashbackPercent(new BigDecimal("10.00"));
        selection.setState(SelectionState.SELECTED);
        selection.setIdempotencyKey("idem-selection-123");
        selection.setSelectedAt(LocalDateTime.now());
        selectionRepository.save(selection);
    }

    private String bearerToken(User user) {
        return "Bearer " + jwtService.generateToken(user);
    }
}
