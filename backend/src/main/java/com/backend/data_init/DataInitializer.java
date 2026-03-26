package com.backend.data_init;


import com.backend.model.entity.AuditEvent;
import com.backend.model.entity.Cashback;
import com.backend.model.entity.CashbackBudget;
import com.backend.model.entity.CashbackPercentPrediction;
import com.backend.model.entity.CashbackSpendEvent;
import com.backend.model.entity.CashbackStats;
import com.backend.model.entity.ClientCashbackProgress;
import com.backend.model.entity.ClientCashbackSelection;
import com.backend.model.entity.ClientTotalProgress;
import com.backend.model.entity.User;
import com.backend.model.enums.AuditEntityType;
import com.backend.model.enums.BudgetState;
import com.backend.model.enums.CashbackPercentSource;
import com.backend.model.enums.CashbackStatus;
import com.backend.model.enums.SelectionState;
import com.backend.model.enums.UserRole;
import com.backend.repository.AuditEventRepository;
import com.backend.repository.CashbackBudgetRepository;
import com.backend.repository.CashbackPercentPredictionRepository;
import com.backend.repository.CashbackRepository;
import com.backend.repository.CashbackSpendEventRepository;
import com.backend.repository.CashbackStatsRepository;
import com.backend.repository.ClientCashbackProgressRepository;
import com.backend.repository.ClientCashbackSelectionRepository;
import com.backend.repository.ClientTotalProgressRepository;
import com.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@Profile("!test")
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JdbcTemplate jdbcTemplate;
    private final CashbackRepository cashbackRepository;
    private final CashbackBudgetRepository cashbackBudgetRepository;
    private final CashbackPercentPredictionRepository cashbackPercentPredictionRepository;
    private final ClientCashbackSelectionRepository clientCashbackSelectionRepository;
    private final CashbackSpendEventRepository cashbackSpendEventRepository;
    private final ClientCashbackProgressRepository clientCashbackProgressRepository;
    private final ClientTotalProgressRepository clientTotalProgressRepository;
    private final CashbackStatsRepository cashbackStatsRepository;
    private final AuditEventRepository auditEventRepository;

    @Value("${ADMIN_EMAIL}")
    private String adminEmail;

    @Value("${ADMIN_FULLNAME}")
    private String adminFullName;

    @Value("${ADMIN_PASSWORD}")
    private String adminPassword;

    @Value("${app.seed.demo.enabled:false}")
    private boolean demoSeedEnabled;

    @Value("${app.seed.demo.user-password:demo12345}")
    private String demoUserPassword;

    @Override
    public void run(String... args) {
        if (!ensureUsersTable() || !usersTableExists()) {
            log.warn("Users table is missing; skipping admin initialization.");
            return;
        }
        if (!userRepository.existsByEmail(adminEmail)) {
            User admin = new User();
            admin.setEmail(adminEmail);
            admin.setPassword(passwordEncoder.encode(adminPassword));
            admin.setRole(UserRole.ADMIN);

            userRepository.save(admin);
            log.info("Admin user created with email: {}", adminEmail);
        } else {
            log.info("Admin user already exists.");
        }

        seedSeedAccounts();
        ensureAllClientUsersHavePartyRk();

        if (demoSeedEnabled) {
            seedDemoData();
        } else {
            log.info("Demo data seeding is disabled. Set app.seed.demo.enabled=true to enable.");
        }
    }

    private boolean ensureUsersTable() {
        try {
            jdbcTemplate.execute(
                "CREATE TABLE IF NOT EXISTS users (" +
                    "id UUID PRIMARY KEY, " +
                    "email VARCHAR(254) UNIQUE NOT NULL, " +
                    "role VARCHAR(10) NOT NULL, " +
                    "password VARCHAR(255) NOT NULL" +
                ")"
            );
            return true;
        } catch (DataAccessException ex) {
            log.error("Failed to ensure users table exists.", ex);
            return false;
        }
    }

    private boolean usersTableExists() {
        try {
            Boolean exists = jdbcTemplate.queryForObject(
                "SELECT to_regclass('public.users') IS NOT NULL",
                Boolean.class
            );
            return Boolean.TRUE.equals(exists);
        } catch (DataAccessException ex) {
            log.error("Failed to check users table existence.", ex);
            return false;
        }
    }

    private static final String SEED_ADMIN_PASSWORD = "AdminPass123!";
    private static final String SEED_USER_PASSWORD = "UserPass123!";
    private static final int HISTORICAL_CASHBACKS_COUNT = 10;
    private static final List<CashbackTemplate> CASHBACK_TEMPLATES = List.of(
            new CashbackTemplate("Образование", "Education", "Образование", 9, "Образование — Универ им. Ломоносова"),
            new CashbackTemplate("Рестораны", "Restaurants", "Рестораны", 7, "Ресторан — Клод Моне"),
            new CashbackTemplate("Аптеки", "Pharmacy", "Аптеки", 8, "Аптеки — 36,6"),
            new CashbackTemplate("Развлечения", "Entertainment", "Развлечения", 11, "Кино — Каро Фильм"),
            new CashbackTemplate("Ж/д билеты", "Railway tickets", "Ж/д билеты", 10, "Ж/д — РЖД Сапсан"),
            new CashbackTemplate("Книги и канцтовары", "Books and stationery", "Книги и\u00A0канцтовары", 9, "Книги — Читай-город"),
            new CashbackTemplate("Ремонт и мебель", "Home and furniture", "Ремонт и\u00A0мебель", 12, "Ремонт — Леруа Мерлен"),
            new CashbackTemplate("Красота", "Beauty", "Красота", 10, "Красота — Рив Гош"),
            new CashbackTemplate("Такси", "Taxi", "Такси", 6, "Такси — Ситимобил"),
            new CashbackTemplate("Одежда и обувь", "Clothing and shoes", "Одежда и обувь", 12, "Одежда — Ostin"),
            new CashbackTemplate("Цветы", "Flowers", "Цветы", 8, "Цветы — Цветоптторг"),
            new CashbackTemplate("Искусство", "Art", "Искусство", 9, "Искусство — Третьяковская галерея"),
            new CashbackTemplate("Спорттовары", "Sports goods", "Спорттовары", 11, "Спорт — Декатлон"),
            new CashbackTemplate("Музыка", "Music", "Музыка", 8, "Музыка — Главная филармония"),
            new CashbackTemplate("Каршеринг", "Car sharing", "Каршеринг", 7, "Каршеринг — Делимобиль"),
            new CashbackTemplate("Супермаркеты", "Supermarkets", "Супермаркеты", 5, "Супермаркеты — Пятерочка"),
            new CashbackTemplate("Подарки и творчество", "Gifts and crafts", "Подарки и творчество", 10, "Подарки — Леонардо"),
            new CashbackTemplate("Автоуслуги", "Auto services", "Автоуслуги", 9, "Авто — Шиномонтаж у дяди Васи"),
            new CashbackTemplate("Животные", "Pets", "Животные", 13, "Зоо — Четыре лапы"),
            new CashbackTemplate("Фастфуд", "Fast food", "Фастфуд", 6, "Фастфуд — Вкусно — и точка"),
            new CashbackTemplate("Заправки", "Gas stations", "Заправки", 9, "Заправки — Лукойл")
    );

    private void seedSeedAccounts() {
        List<String> adminEmails = List.of(
            "admin1@cashback.local",
            "admin2@cashback.local",
            "admin3@cashback.local",
            "admin4@cashback.local",
            "admin5@cashback.local",
            "admin6@cashback.local",
            "admin7@cashback.local",
            "admin8@cashback.local",
            "admin9@cashback.local",
            "admin10@cashback.local"
        );
        List<String> userEmails = List.of(
            "user1@cashback.local",
            "user2@cashback.local",
            "user3@cashback.local",
            "user4@cashback.local",
            "user5@cashback.local",
            "user6@cashback.local",
            "user7@cashback.local",
            "user8@cashback.local",
            "user9@cashback.local",
            "user10@cashback.local"
        );
        // party_rk с самой полной метадатой в reference_merged (soc_dem и т.д.) — для персонализованных ML-рекомендаций
        List<Long> partyRkIds = List.of(
            162041L, 107912L, 19333L, 134307L, 787L,
            44867L, 134245L, 136017L, 117448L, 156936L
        );

        int created = 0;
        for (String email : adminEmails) {
            if (!userRepository.existsByEmail(email)) {
                User admin = new User();
                admin.setEmail(email);
                admin.setPassword(passwordEncoder.encode(SEED_ADMIN_PASSWORD));
                admin.setRole(UserRole.ADMIN);
                userRepository.save(admin);
                created++;
            }
        }
        for (int i = 0; i < userEmails.size(); i++) {
            String email = userEmails.get(i);
            Long partyRk = partyRkIds.get(i);
            var existing = userRepository.findByEmail(email);
            if (existing.isPresent()) {
                User u = existing.get();
                if (u.getPartyRk() == null) {
                    u.setPartyRk(partyRk);
                    userRepository.save(u);
                }
            } else {
                User user = new User();
                user.setEmail(email);
                user.setPassword(passwordEncoder.encode(SEED_USER_PASSWORD));
                user.setRole(UserRole.USER);
                user.setPartyRk(partyRk);
                userRepository.save(user);
                created++;
            }
        }
        if (created > 0) {
            log.info("Seed accounts created: {} (admins + users). See docs/seed-credentials.txt for credentials.", created);
        }
    }

    /** Выставляет party_rk всем USER с null (старые БД, регистрация через API и т.д.), чтобы вызывался ML. */
    private void ensureAllClientUsersHavePartyRk() {
        List<User> withoutPartyRk = userRepository.findByRoleAndPartyRkIsNull(UserRole.USER);
        if (withoutPartyRk.isEmpty()) {
            return;
        }
        for (User u : withoutPartyRk) {
            u.setPartyRk(DEMO_PARTY_RK);
            userRepository.save(u);
        }
        log.info("Set party_rk for {} client user(s) that had null (ML recommendations will now be used).", withoutPartyRk.size());
    }

    private void seedDemoData() {
        long existingCashbackCount = cashbackRepository.count();
        String period = YearMonth.now().toString();
        List<Cashback> cashbacks = ensureCashbackCatalog(period);
        seedHistoricalCashbacks();

        if (existingCashbackCount > 0) {
            log.info("Cashback catalog ensured for period {}. Existing data detected; skipping demo facts seeding.", period);
            return;
        }

        User firstClient = upsertDemoUser("client-1001@cashback.local");
        User secondClient = upsertDemoUser("client-1002@cashback.local");

        cashbackBudgetRepository.saveAll(buildBudgets(cashbacks, period));
        cashbackPercentPredictionRepository.saveAll(buildPredictions(cashbacks, period));

        List<ClientCashbackSelection> selections = clientCashbackSelectionRepository.saveAll(
                buildSelections(List.of(firstClient, secondClient), cashbacks, period)
        );
        List<CashbackSpendEvent> spendEvents = cashbackSpendEventRepository.saveAll(buildSpendEvents(selections, period));

        clientCashbackProgressRepository.saveAll(buildClientCashbackProgress(spendEvents, period));
        clientTotalProgressRepository.saveAll(buildClientTotalProgress(spendEvents, period));
        cashbackStatsRepository.saveAll(buildCashbackStats(cashbacks, selections, spendEvents, period));
        auditEventRepository.saveAll(buildAuditEvents(cashbacks, spendEvents));

        log.info(
                "Demo data seeded: users={}, cashbacks={}, selections={}, spendEvents={}",
                2,
                cashbacks.size(),
                selections.size(),
                spendEvents.size()
        );
    }

    /**
     * Создает 10 кешбеков за последние 10 месяцев (без текущего месяца), по одному на период,
     * и прикрепляет к ним различные бюджеты.
     * Идемпотентно: для пары (period, modelCategory) кешбек добавляется один раз,
     * для пары (cashback, period) бюджет добавляется один раз.
     */
    private void seedHistoricalCashbacks() {
        YearMonth currentMonth = YearMonth.now();
        int cashbacksAdded = 0;
        int budgetsAdded = 0;

        for (int i = 0; i < HISTORICAL_CASHBACKS_COUNT; i++) {
            CashbackTemplate template = CASHBACK_TEMPLATES.get(i % CASHBACK_TEMPLATES.size());
            String period = currentMonth.minusMonths(i + 1L).toString();

            Cashback cashback = cashbackRepository.findByPeriod(period).stream()
                    .filter(existing -> template.modelCategory().equals(existing.getModelCategory()))
                    .findFirst()
                    .orElse(null);

            if (cashback == null) {
                Cashback newCashback = new Cashback();
                newCashback.setName(template.name());
                newCashback.setEngName(template.engName());
                newCashback.setSubtitle(template.placeOfSale() + " (" + period + ")");
                newCashback.setIconUrl("https://cdn.cashback.local/icons/history-" + (i + 1) + ".png");
                newCashback.setStatus(CashbackStatus.ARCHIVED);
                newCashback.setCashbackPercentMin(new BigDecimal("1.00"));
                newCashback.setCashbackPercentMax(new BigDecimal("20.00"));
                newCashback.setCashbackPercentDefault(new BigDecimal(template.defaultPercent() + ".00"));
                newCashback.setCashbackPercentSource(CashbackPercentSource.PREDICTED);
                newCashback.setCashbackPercentModelVersion("demo-history-v1");
                newCashback.setModelCategory(template.modelCategory());
                newCashback.setPeriod(period);
                cashback = cashbackRepository.save(newCashback);
                cashbacksAdded++;
            }

            boolean budgetExists = cashbackBudgetRepository
                    .findByCashbackAndPeriod(cashback, period)
                    .isPresent();
            if (budgetExists) {
                continue;
            }

            // Делаем бюджеты различными от месяца к месяцу
            BigDecimal limit = new BigDecimal(12000 + i * 2500).setScale(2, RoundingMode.HALF_UP);
            BigDecimal spent = new BigDecimal(1500 + i * 400).setScale(2, RoundingMode.HALF_UP);
            BigDecimal reserved = new BigDecimal(600 + i * 180).setScale(2, RoundingMode.HALF_UP);

            CashbackBudget budget = new CashbackBudget();
            budget.setCashback(cashback);
            budget.setPeriod(period);
            budget.setBudgetLimit(limit);
            budget.setBudgetSpent(spent);
            budget.setBudgetReserved(reserved);
            budget.setBudgetAvailable(limit.subtract(spent).subtract(reserved));
            budget.setHardCap(Boolean.TRUE);
            budget.setBudgetState(budgetState(limit, spent, reserved));

            cashbackBudgetRepository.save(budget);
            budgetsAdded++;
        }

        log.info("Historical cashback seed ensured: cashbacksAdded={}, budgetsAdded={}.", cashbacksAdded, budgetsAdded);
    }

    /** party_rk для демо-пользователей (должен быть из ML-датасета, чтобы вызывался реальный ML, а не stub). */
    private static final long DEMO_PARTY_RK = 46018L;

    private User upsertDemoUser(String email) {
        var existing = userRepository.findByEmail(email);
        if (existing.isPresent()) {
            User u = existing.get();
            if (u.getPartyRk() == null) {
                u.setPartyRk(DEMO_PARTY_RK);
                userRepository.save(u);
            }
            return u;
        }
        User user = new User();
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(demoUserPassword));
        user.setRole(UserRole.USER);
        user.setPartyRk(DEMO_PARTY_RK);
        return userRepository.save(user);
    }

    private List<Cashback> buildCashbacks(String period) {
        List<Cashback> result = new ArrayList<>();
        for (int i = 0; i < CASHBACK_TEMPLATES.size(); i++) {
            CashbackTemplate template = CASHBACK_TEMPLATES.get(i);
            Cashback cashback = new Cashback();
            cashback.setName(template.name());
            cashback.setEngName(template.engName());
            cashback.setSubtitle(template.placeOfSale());
            cashback.setIconUrl("https://cdn.cashback.local/icons/demo-" + (i + 1) + ".png");
            cashback.setStatus(CashbackStatus.ACTIVE);
            cashback.setCashbackPercentMin(new BigDecimal("1.00"));
            cashback.setCashbackPercentMax(new BigDecimal("20.00"));
            cashback.setCashbackPercentDefault(new BigDecimal(template.defaultPercent() + ".00"));
            cashback.setCashbackPercentSource(CashbackPercentSource.PREDICTED);
            cashback.setCashbackPercentModelVersion("demo-v1");
            cashback.setModelCategory(template.modelCategory());
            cashback.setPeriod(period);
            result.add(cashback);
        }

        return result;
    }

    private List<Cashback> ensureCashbackCatalog(String period) {
        List<Cashback> existing = cashbackRepository.findByPeriod(period);
        Map<String, Cashback> existingByCategory = existing.stream()
                .filter(cashback -> cashback.getModelCategory() != null)
                .collect(LinkedHashMap::new, (map, cashback) -> map.put(cashback.getModelCategory(), cashback), Map::putAll);

        List<Cashback> toCreate = buildCashbacks(period).stream()
                .filter(cashback -> !existingByCategory.containsKey(cashback.getModelCategory()))
                .toList();
        if (!toCreate.isEmpty()) {
            cashbackRepository.saveAll(toCreate);
        }

        List<Cashback> fullCatalog = cashbackRepository.findByPeriod(period);
        log.info("Cashback catalog for period {} contains {} categories ({} added).",
                period, fullCatalog.size(), toCreate.size());
        return fullCatalog;
    }

    private record CashbackTemplate(String name, String engName, String modelCategory, int defaultPercent, String placeOfSale) {
    }

    private List<CashbackBudget> buildBudgets(List<Cashback> cashbacks, String period) {
        List<CashbackBudget> result = new ArrayList<>();
        for (int i = 0; i < cashbacks.size(); i++) {
            BigDecimal limit = new BigDecimal(20000 + i * 3000).setScale(2, RoundingMode.HALF_UP);
            BigDecimal spent = new BigDecimal(2500 + i * 350).setScale(2, RoundingMode.HALF_UP);
            BigDecimal reserved = new BigDecimal(700 + i * 150).setScale(2, RoundingMode.HALF_UP);

            CashbackBudget budget = new CashbackBudget();
            budget.setCashback(cashbacks.get(i));
            budget.setPeriod(period);
            budget.setBudgetLimit(limit);
            budget.setBudgetSpent(spent);
            budget.setBudgetReserved(reserved);
            budget.setBudgetAvailable(limit.subtract(spent).subtract(reserved));
            budget.setHardCap(Boolean.TRUE);
            budget.setBudgetState(budgetState(limit, spent, reserved));
            result.add(budget);
        }
        return result;
    }

    private BudgetState budgetState(BigDecimal limit, BigDecimal spent, BigDecimal reserved) {
        BigDecimal available = limit.subtract(spent).subtract(reserved);
        if (available.signum() <= 0) {
            return BudgetState.EXHAUSTED;
        }

        BigDecimal threshold = limit.multiply(new BigDecimal("0.10"));
        if (available.compareTo(threshold) <= 0) {
            return BudgetState.LOW;
        }
        return BudgetState.AVAILABLE;
    }

    private List<CashbackPercentPrediction> buildPredictions(List<Cashback> cashbacks, String period) {
        List<CashbackPercentPrediction> result = new ArrayList<>();
        for (int i = 0; i < cashbacks.size(); i++) {
            CashbackPercentPrediction prediction = new CashbackPercentPrediction();
            prediction.setCashback(cashbacks.get(i));
            prediction.setPeriod(period);
            prediction.setPredictedCashbackPercent(cashbacks.get(i).getCashbackPercentDefault());
            prediction.setModelVersion("demo-model-v1");
            prediction.setConfidence(new BigDecimal("0.8500"));
            prediction.setFeaturesJson("{\"source\":\"seeder\",\"segment\":\"demo\"}");
            prediction.setPredictedAt(LocalDateTime.now().minusDays(i));
            result.add(prediction);
        }
        return result;
    }

    private List<ClientCashbackSelection> buildSelections(List<User> users, List<Cashback> cashbacks, String period) {
        List<ClientCashbackSelection> result = new ArrayList<>();
        for (int userIndex = 0; userIndex < users.size(); userIndex++) {
            UUID recommendationSessionId = UUID.randomUUID();
            for (int rank = 1; rank <= 3; rank++) {
                int cashbackIndex = userIndex * 3 + (rank - 1);
                Cashback cashback = cashbacks.get(cashbackIndex);

                ClientCashbackSelection selection = new ClientCashbackSelection();
                selection.setUser(users.get(userIndex));
                selection.setCashback(cashback);
                selection.setPeriod(period);
                selection.setRecommendationSessionId(recommendationSessionId);
                selection.setSourceRank(rank);
                selection.setSelectedCashbackPercent(cashback.getCashbackPercentDefault());
                selection.setState(SelectionState.SELECTED);
                selection.setIdempotencyKey("seed-selection-u" + (userIndex + 1) + "-r" + rank + "-" + UUID.randomUUID());
                selection.setSelectedAt(LocalDateTime.now().minusHours(rank));
                result.add(selection);
            }
        }
        return result;
    }

    private List<CashbackSpendEvent> buildSpendEvents(List<ClientCashbackSelection> selections, String period) {
        List<CashbackSpendEvent> result = new ArrayList<>();
        for (int i = 0; i < selections.size(); i++) {
            ClientCashbackSelection selection = selections.get(i);
            BigDecimal amountSpent = new BigDecimal(1000 + i * 250).setScale(2, RoundingMode.HALF_UP);
            BigDecimal cashbackSaved = amountSpent
                    .multiply(selection.getSelectedCashbackPercent())
                    .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);

            CashbackSpendEvent event = new CashbackSpendEvent();
            event.setUser(selection.getUser());
            event.setCashback(selection.getCashback());
            event.setPeriod(period);
            event.setAmountSpent(amountSpent);
            event.setCashbackPercentApplied(selection.getSelectedCashbackPercent());
            event.setCashbackSaved(cashbackSaved);
            event.setIdempotencyKey("seed-spend-" + (i + 1) + "-" + UUID.randomUUID());
            event.setSpentAt(LocalDateTime.now().minusDays(i));
            result.add(event);
        }
        return result;
    }

    private List<ClientCashbackProgress> buildClientCashbackProgress(List<CashbackSpendEvent> spendEvents, String period) {
        Map<String, ClientCashbackProgress> progressByKey = new LinkedHashMap<>();

        for (CashbackSpendEvent event : spendEvents) {
            String key = event.getUser().getId() + "|" + event.getCashback().getCashbackId();
            ClientCashbackProgress progress = progressByKey.computeIfAbsent(key, ignored -> {
                ClientCashbackProgress value = new ClientCashbackProgress();
                value.setUser(event.getUser());
                value.setCashback(event.getCashback());
                value.setPeriod(period);
                value.setTotalSpent(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                value.setTotalSaved(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                value.setSpendOperations(0L);
                return value;
            });

            progress.setTotalSpent(progress.getTotalSpent().add(event.getAmountSpent()));
            progress.setTotalSaved(progress.getTotalSaved().add(event.getCashbackSaved()));
            progress.setSpendOperations(progress.getSpendOperations() + 1);
            progress.setUpdatedAt(LocalDateTime.now());
        }

        return new ArrayList<>(progressByKey.values());
    }

    private List<ClientTotalProgress> buildClientTotalProgress(List<CashbackSpendEvent> spendEvents, String period) {
        Map<UUID, ClientTotalProgress> progressByUserId = new HashMap<>();

        for (CashbackSpendEvent event : spendEvents) {
            UUID userId = event.getUser().getId();
            ClientTotalProgress progress = progressByUserId.computeIfAbsent(userId, ignored -> {
                ClientTotalProgress value = new ClientTotalProgress();
                value.setUser(event.getUser());
                value.setPeriod(period);
                value.setTotalSpent(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                value.setTotalSaved(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                value.setSpendOperations(0L);
                return value;
            });

            progress.setTotalSpent(progress.getTotalSpent().add(event.getAmountSpent()));
            progress.setTotalSaved(progress.getTotalSaved().add(event.getCashbackSaved()));
            progress.setSpendOperations(progress.getSpendOperations() + 1);
            progress.setUpdatedAt(LocalDateTime.now());
        }

        return progressByUserId.values().stream()
                .sorted(Comparator.comparing(value -> value.getUser().getEmail()))
                .toList();
    }

    private List<CashbackStats> buildCashbackStats(
            List<Cashback> cashbacks,
            List<ClientCashbackSelection> selections,
            List<CashbackSpendEvent> spendEvents,
            String period
    ) {
        Map<UUID, Long> selectionsByCashback = new HashMap<>();
        for (ClientCashbackSelection selection : selections) {
            UUID cashbackId = selection.getCashback().getCashbackId();
            selectionsByCashback.put(cashbackId, selectionsByCashback.getOrDefault(cashbackId, 0L) + 1);
        }

        Map<UUID, List<CashbackSpendEvent>> spendByCashback = new HashMap<>();
        for (CashbackSpendEvent spendEvent : spendEvents) {
            UUID cashbackId = spendEvent.getCashback().getCashbackId();
            spendByCashback.computeIfAbsent(cashbackId, ignored -> new ArrayList<>()).add(spendEvent);
        }

        List<CashbackStats> result = new ArrayList<>();
        for (int i = 0; i < cashbacks.size(); i++) {
            Cashback cashback = cashbacks.get(i);
            UUID cashbackId = cashback.getCashbackId();

            long impressions = 50L + i * 10L;
            long selectionsCount = selectionsByCashback.getOrDefault(cashbackId, 0L);
            List<CashbackSpendEvent> cashbackSpends = spendByCashback.getOrDefault(cashbackId, List.of());
            long spendOperations = cashbackSpends.size();

            BigDecimal gmv = cashbackSpends.stream()
                    .map(CashbackSpendEvent::getAmountSpent)
                    .reduce(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP), BigDecimal::add);
            BigDecimal cashbackFact = cashbackSpends.stream()
                    .map(CashbackSpendEvent::getCashbackSaved)
                    .reduce(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP), BigDecimal::add);

            CashbackStats stats = new CashbackStats();
            stats.setCashback(cashback);
            stats.setPeriod(period);
            stats.setImpressions(impressions);
            stats.setSelections(selectionsCount);
            stats.setSelectionRate(calculateRate(selectionsCount, impressions));
            stats.setSpendOperations(spendOperations);
            stats.setGmvFact(gmv);
            stats.setCashbackFact(cashbackFact);
            stats.setCostRateFact(calculateCostRate(cashbackFact, gmv));
            stats.setUpdatedAt(LocalDateTime.now());
            result.add(stats);
        }
        return result;
    }

    private BigDecimal calculateRate(long numerator, long denominator) {
        if (denominator == 0L) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(numerator)
                .divide(BigDecimal.valueOf(denominator), 4, RoundingMode.HALF_UP);
    }

    private BigDecimal calculateCostRate(BigDecimal cashbackFact, BigDecimal gmv) {
        if (gmv.signum() == 0) {
            return BigDecimal.ZERO.setScale(4, RoundingMode.HALF_UP);
        }
        return cashbackFact.divide(gmv, 4, RoundingMode.HALF_UP);
    }

    private List<AuditEvent> buildAuditEvents(List<Cashback> cashbacks, List<CashbackSpendEvent> spendEvents) {
        List<AuditEvent> result = new ArrayList<>();

        for (Cashback cashback : cashbacks) {
            AuditEvent event = new AuditEvent();
            event.setEntityType(AuditEntityType.CASHBACK);
            event.setEntityId(cashback.getCashbackId().toString());
            event.setAction("seed_created");
            event.setActorId("system-seeder");
            event.setAfterJson("{\"name\":\"" + cashback.getName() + "\",\"period\":\"" + cashback.getPeriod() + "\"}");
            result.add(event);
        }

        for (CashbackSpendEvent spendEvent : spendEvents) {
            AuditEvent event = new AuditEvent();
            event.setEntityType(AuditEntityType.SPEND_EVENT);
            event.setEntityId(spendEvent.getSpendEventId().toString());
            event.setAction("seed_created");
            event.setActorId(spendEvent.getUser().getId().toString());
            event.setAfterJson(
                    "{\"cashbackId\":\"" + spendEvent.getCashback().getCashbackId() + "\",\"amountSpent\":\"" + spendEvent.getAmountSpent() + "\"}"
            );
            result.add(event);
        }

        return result;
    }
}
