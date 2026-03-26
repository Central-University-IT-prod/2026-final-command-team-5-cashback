# Backend — путеводитель

Бэкенд MVP персонализированного кешбэка: Spring Boot 4, Java 17, JWT, JPA, PostgreSQL. Роли: **USER** (клиент) и **ADMIN**. Основной сценарий: **recommend → select → spend → progress**.

---

## Быстрый старт (Docker)

Запуск всего стека из **корня репозитория** (PostgreSQL, backend, ML-сервис, Caddy, frontend и др.):

```bash
cp .env.example .env   # при необходимости задать переменные
docker compose up --build
```

Backend поднимается как сервис `backend`: внутри контейнера слушает порт `8080`, на хост проброшен **8081**.

**Доступ к API:**

- **Напрямую к backend:** `http://localhost:8081` (порт из `docker-compose.yml`: `8081:8080`)
- **Через Caddy (если открыт порт 80):** `http://localhost/api` — прокси на backend; Swagger по тому же хосту.

**Полезные URL при работе через Docker:**

| Ресурс | Напрямую (backend :8081) | Через Caddy (:80) |
|--------|---------------------------|-------------------|
| Swagger UI | http://localhost:8081/swagger-ui.html | http://\<хост\>/swagger-ui.html |
| OpenAPI JSON | http://localhost:8081/v3/api-docs | http://\<хост\>/v3/api-docs |
| Health | http://localhost:8081/actuator/health | — |
| Prometheus | http://localhost:8081/actuator/prometheus | — |
| API v1 | http://localhost:8081/api/v1/... | http://\<хост\>/api/v1/... |

В compose для backend заданы: `DB_HOST=postgres`, `MODEL_SERVICE_URL=http://model-service:8000`. Файл env: `backend/src/main/.env` (см. корневой `.env.example`).

**Локальный запуск без Docker** (для разработки):

```bash
cd backend
# Нужны: Java 17+, запущенный PostgreSQL, опционально ML на :8000
./gradlew bootRun
```

Порт задаётся через `SERVER_PORT` (по умолчанию в `application.properties` — 8080).  

---

## Стек и зависимости

| Назначение | Технология |
|------------|------------|
| Framework | Spring Boot 4.x |
| Java | 17 |
| Безопасность | Spring Security, JWT (jjwt 0.11.5), BCrypt |
| Данные | Spring Data JPA, PostgreSQL |
| API | REST, Spring Web, Bean Validation |
| Документация | SpringDoc OpenAPI 3 (Swagger UI) |
| Мониторинг | Actuator, Micrometer Prometheus |
| Логирование | Logstash Logback Encoder |

Конфигурация: `build.gradle`, переменные окружения и `src/main/resources/application.properties`.

---

## Структура проекта

```
backend/
├── build.gradle
├── src/
│   ├── main/
│   │   ├── java/com/backend/
│   │   │   ├── BackendApplication.java    # Точка входа
│   │   │   ├── controller/                # HTTP API
│   │   │   ├── service/
│   │   │   │   ├── interfaces/            # Контракты сервисов
│   │   │   │   └── impl/                  # Реализации + JWT, ML-клиент
│   │   │   ├── repository/                # Spring Data JPA
│   │   │   ├── model/
│   │   │   │   ├── entity/                # JPA-сущности
│   │   │   │   ├── dto/                   # Request/Response
│   │   │   │   └── enums/
│   │   │   ├── config/                    # Security, JWT, OpenAPI, исключения
│   │   │   └── data_init/                 # Демо-данные (seed)
│   │   └── resources/
│   │       └── application.properties
│   └── test/java/com/backend/             # Юнит- и интеграционные тесты
└── README.md
```

---

## Контроллеры и API

Все публичные API под префиксом `/api/v1/`. Роли проверяются в Security и в контроллерах (например, client-эндпоинты только для `USER`).

### Auth — без токена

| Метод | Путь | Описание |
|-------|------|----------|
| POST | `/api/v1/auth/register` | Регистрация (по умолчанию роль USER) |
| POST | `/api/v1/auth/login` | Вход, в ответе JWT |
| GET | `/api/v1/auth/me` | Текущий пользователь (нужен токен) |

**Контроллер:** `AuthController`.

### Client — кешбэк для клиента (роль USER)

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/v1/cashbacks?period=YYYY-MM` | До 5 персонализированных офферов (recommend) |
| POST | `/api/v1/cashbacks/selection` | Выбор офферов (до 3), заголовок `Idempotency-Key` |
| GET | `/api/v1/cashbacks/selection?period=YYYY-MM` | Текущий выбор за период |
| POST | `/api/v1/cashbacks/{cashbackId}/spend` | Трата по выбранному офферу, `Idempotency-Key` |

**Контроллеры:** `ClientCashbackController`, `SpendController`.  
Идентификация клиента только из JWT, не из query/body.

### Progress — прогресс клиента (роль USER)

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/v1/progress?period=YYYY-MM` | Прогресс по офферам и общий за период |

**Контроллер:** `ProgressController`.

### Admin — управление офферами (роль ADMIN)

| Метод | Путь | Описание |
|-------|------|----------|
| POST | `/api/v1/admin/cashbacks` | Создать оффер |
| GET | `/api/v1/admin/cashbacks` | Список (опционально `period`, `status`) |
| GET | `/api/v1/admin/cashbacks/{id}` | Один оффер |
| PUT | `/api/v1/admin/cashbacks/{id}` | Обновить оффер |
| POST | `/api/v1/admin/cashbacks/{id}/status` | Сменить статус (ACTIVE/DRAFT/…) |
| PUT | `/api/v1/admin/cashbacks/{id}/budget` | Создать/обновить бюджет |
| GET | `/api/v1/admin/cashbacks/{id}/stats` | Статистика по офферу (опционально `period`) |
| GET | `/api/v1/admin/cashbacks/category-mean-scores` | Средние скоринги по категориям |

**Контроллер:** `AdminCashbackController`.

### Audit

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/v1/audit/events?period=YYYY-MM&entityType=...` | События аудита (entityType опционален) |

**Контроллер:** `AuditController`.

### Служебные

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/v1/ping`, `/ping` | Проверка доступности (без авторизации) |
| GET | `/swagger-ui/**`, `/v3/api-docs/**` | Документация API |
| GET | `/actuator/health`, `/actuator/prometheus` | Health и метрики |

---

## Безопасность

- **Stateless:** сессии не хранятся, каждый запрос проверяется по JWT.
- **Публичные пути:** `/api/v1/auth/**`, `/api/v1/ping`, `/ping`, Swagger, Actuator.
- **ADMIN:** пути `/api/v1/admin/**`, а также (если есть) fraud-rules, users, stats — по конфигу Security.
- **Остальное:** требуется валидный JWT (`Authorization: Bearer <token>`).

Цепочка: `RequestLoggingFilter` → `JwtAuthenticationFilter` → контроллер. Ошибки авторизации возвращают JSON в формате `ApiError` (401/403).

Конфигурация: `config/SecurityConfig`, `config/JwtAuthenticationFilter`, `service/impl/JwtService`.

---

## Сервисы (бизнес-логика)

- **CashbackClientService** — выдача топ-5, выбор офферов, получение текущего выбора. Интеграция с ML (recommend) и fallback; сохранение recommendation session в БД.
- **SpendService** — трата по выбранному офферу: идемпотентность по `Idempotency-Key`, проверка лимитов и бюджета (`hard_cap`), обновление прогресса и статистики.
- **ProgressService** — агрегаты прогресса клиента за период.
- **CashbackAdminService** — CRUD офферов, статусы, бюджет, статистика, category mean scores.
- **AuditService** — выборка событий аудита по периоду и типу сущности.
- **RecommendationSessionStore** — создание/сохранение сессий рекомендаций в PostgreSQL.
- **ModelServiceClient** — вызов ML-сервиса (ранжирование, при недоступности — random fallback).
- **AuthorizationService** — разрешение пользователя из заголовка `Authorization`.
- **JwtService** — генерация и проверка JWT.

Интерфейсы в `service/interfaces/`, реализации в `service/impl/`.

---

## Интеграция с внешним сервисом предсказаний (ML)

Бэкенд получает **ранжированные рекомендации** и **предсказания по категориям** от внешнего ML-сервиса (проект ModelsTrain). Интеграция используется при выдаче клиенту топ-5 офферов (`GET /api/v1/cashbacks`).

**Настройка:** URL задаётся переменной `model.service.url` (в Docker: `http://model-service:8000`). Конфигурация и HTTP-клиент: `config/ModelServiceConfig`, вызовы — `service/impl/ModelServiceClient`.

**Endpoint:** `POST {model.service.url}/v1/cashbacks/recommendations`

**Запрос (тело):** список пар «оффер × контекст» для клиента: `party_rk`, период (`hcb_month`), категория оффера (`loyalty_cashback_category_nm`), процент кешбэка (`cb_percent`), при наличии — `budget_per_client`; плюс `top_k` (5), `client_id` (party_rk пользователя), `month`. Формат DTO: `ModelRecommendationRequest`.

**Ответ:** идентификаторы офферов в порядке предпочтения, список предсказаний по категориям (скор, ожидаемый кешбэк), опционально — полный список категорий с скорами (`items`) и важность фичей по категориям (`per_category_feature_importance`). DTO: `ModelRecommendationResponse`.

**Таймауты:** connect 3 с, read 15 с (`ModelServiceConfig`). При любой ошибке вызова или пустом/невалидном ответе бэкенд не падает: возвращается `Optional.empty()`, и **CashbackClientServiceImpl** переходит на fallback — случайное ранжирование (`stub-random-v1`). Если у пользователя нет `party_rk` (нет признаков для модели), запрос к ML не отправляется, сразу используется stub.

Итог: клиент всегда получает до 5 офферов; при доступном ML они ранжируются по предсказаниям модели, при недоступности или отсутствии данных — случайный порядок. Предсказания по категориям (ожидаемый кешбэк) сохраняются в recommendation session и отдаются в ответе клиенту.

---

## Модель данных (кратко)

Основные сущности (подробнее — `docs/domain-model.md` в корне репозитория):

- **User** — учётная запись, роль ADMIN/USER.
- **Cashback** — определение оффера (диапазон процентов, период, статус).
- **CashbackBudget** — бюджет на период и его расход.
- **RecommendationSession** — сохранённый топ-5 для клиента и периода.
- **ClientCashbackSelection** — выбранные офферы (привязка к сессии и `selected_cashback_percent`).
- **CashbackSpendEvent** — события трат.
- **ClientCashbackProgress** / **ClientTotalProgress** — прогресс по офферу и суммарный.
- **CashbackStats** — агрегаты по офферу за период.
- **AuditEvent** — аудит изменений.

Период везде в формате `YYYY-MM`.

---

## Переходы состояний (основные сущности)

Детальная схема сущностей и связей: `docs/db_entities.md` и `docs/domain-model.md` (в корне репозитория). Ниже — ключевые state transitions, которые важны для demo и тестов.

### Cashback (оффер)

- `DRAFT -> ACTIVE` — публикация оффера (`POST /api/v1/admin/cashbacks/{id}/status`).
- `ACTIVE -> PAUSED` — временная остановка выдачи/использования.
- `PAUSED -> ACTIVE` — возврат в активный статус.
- `ACTIVE|PAUSED -> ARCHIVED` — завершение жизненного цикла оффера.

Ограничение: операции выбора/трат допускаются только для офферов, удовлетворяющих бизнес-валидациям сервиса (включая статус и период).

### ClientCashbackSelection (выбор клиента)

- `SELECTED` — состояние после успешного `POST /api/v1/cashbacks/selection`.
- Повтор запроса с тем же `Idempotency-Key` не создаёт дубликат (возвращается идемпотентный результат).
- Попытка выбрать >3 офферов или выбрать без валидного `recommendation_session_id` отклоняется.

### CashbackBudget (бюджет оффера)

- `AVAILABLE` — бюджет позволяет проводить траты.
- `EXHAUSTED` — доступный бюджет исчерпан.
- При `hard_cap=true` переход в состояние исчерпания блокирует новые spend-операции (409).

---

## Конфигурация (application.properties и env)

В **Docker** переменные задаются в `docker-compose.yml` и в `backend/src/main/.env` (или корневом `.env` через env_file). В compose уже проставлены: `DB_HOST=postgres`, `MODEL_SERVICE_URL=http://model-service:8000`.

| Переменная / свойство | Описание | По умолчанию / в Docker |
|----------------------|----------|--------------------------|
| `SERVER_PORT` | Порт HTTP внутри контейнера | 8080 |
| `JWT_SECRET` | Секрет для подписи JWT | из .env (в dev — dev-jwt-secret-…) |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Подключение к PostgreSQL | В Docker: хост `postgres`, порт 5432 |
| `MODEL_SERVICE_URL` | URL ML-сервиса | В Docker: http://model-service:8000 |
| `APP_SEED_DEMO_ENABLED` | Включить демо-данные при старте | false |
| `APP_SEED_DEMO_USER_PASSWORD` | Пароль демо-пользователя | demo12345 |

Опционально подключается `backend/src/main/.env[.properties]`; в Docker контейнер получает env из `env_file` и `environment` в compose.

---

## Важные инварианты (не ломать)

1. `GET /api/v1/cashbacks` возвращает не более **5** офферов.
2. Клиент может выбрать не более **3** активных офферов на период.
3. Выбор привязан к существующему `recommendation_session_id` того же пользователя и периода.
4. Трата разрешена только по офферу в статусе выбранного (selection).
5. Выбор и трата идемпотентны по заголовку **Idempotency-Key**.
6. При `hard_cap=true` трата отклоняется (409), если бюджета не хватает.
7. `cashback_percent_default` должен быть в диапазоне `[cashback_percent_min, cashback_percent_max]`.
8. После траты обновляются: spend events, per-offer progress, total progress, stats, budgets.
9. В client API идентификатор клиента берётся только из JWT.
10. Recommendation sessions хранятся в БД и переживают перезапуск.

---

## Как проверить основной сценарий за 5-10 минут

Цель проверки: подтвердить end-to-end цепочку `recommend -> select -> spend -> progress` и увидеть, что admin-метрики/бюджет обновляются согласованно.

1. **Логин клиента** (`POST /api/v1/auth/login`) и получение JWT.
2. **Получение рекомендаций** (`GET /api/v1/cashbacks?period=YYYY-MM`): убедиться, что вернулось не более 5 офферов и есть `recommendation_session_id`.
3. **Выбор офферов** (`POST /api/v1/cashbacks/selection` с `Idempotency-Key`): выбрать до 3 офферов из сессии.
4. **Трата по выбранному офферу** (`POST /api/v1/cashbacks/{cashbackId}/spend` с `Idempotency-Key`): убедиться, что операция проходит только для выбранного оффера.
5. **Проверка прогресса** (`GET /api/v1/progress?period=YYYY-MM`): проверить обновление `total_spent`/`total_saved` и per-offer агрегатов.
6. **Проверка админ-среза** (`GET /api/v1/admin/cashbacks/{id}/stats` и budget endpoint): подтвердить обновление статистики и использования бюджета.
7. **Проверка идемпотентности**: повторить selection/spend с тем же `Idempotency-Key` и убедиться, что дубликат не создаётся.

Подробный демо-сценарий и checklist: `docs/demo-checklist.md`, `docs/product-defense.md`.

---

## Ошибки API

Единый формат: DTO `ApiError` (код, сообщение, traceId, timestamp, path, при валидации — fieldErrors). Обработка в `config/GlobalExceptionHandler`: валидация (400), конфликты (409), недостаточно прав (403), неверный/отсутствующий токен (401) и т.д.

---

## Тесты и сборка

```bash
./gradlew test                    # Все тесты
./gradlew test --tests "com.backend.SomeTest"   # Один класс
./gradlew build                   # Сборка + тесты
```

Что покрыто тестами (по классам/пакетам):

- аутентификация и авторизация (JWT, доступ по ролям, 401/403);
- клиентский сценарий: рекомендации, выбор офферов, траты, прогресс;
- admin-сценарий: CRUD офферов, статусы, бюджеты, статистика;
- обработка ошибок и конфликтов (валидация, business conflicts, idempotency cases).

Как контролируем, что изменения не ломают рабочий сценарий:

- обязательный прогон `./gradlew test` перед merge/релизом;
- сборка `./gradlew build` как smoke-проверка совместимости конфигурации и зависимостей;
- регрессионный фокус на инвариантах: top-5 limit, limit-3 selection, valid recommendation session, spend-only-on-selected, idempotency, hard-cap budget checks;
- ручной e2e smoke по шагам из раздела "Как проверить основной сценарий за 5-10 минут" перед демо/релизом.

Покрытие кода тестами — порядка **60%** (по JaCoCo). Детализацию по пакетам и классам можно посмотреть в отчётах пайплайна CI: артефакты/результаты сборки содержат отчёт JaCoCo (XML/HTML).

Локально отчёт JaCoCo после `./gradlew test`: `build/reports/jacoco/test/html/index.html` (в расчёт не попадают `data_init`, entity, `BackendApplication`). Тесты используют H2 где нужно; для интеграции с PostgreSQL поднимайте БД отдельно или через Docker Compose.

---

## Мониторинг и логи (Docker)

В Docker-стеке настроены **Loki**, **Prometheus** и **Grafana**.

- **Логи (Loki):** бэкенд пишет логи в `/var/log/backend` (volume `backend-logs`). **Promtail** собирает их и отправляет в **Loki**. Просмотр логов — в **Grafana**: выбрать источник данных Loki и строить запросы по логам backend (по лейблам, уровню, тексту).
- **Метрики (Prometheus):** бэкенд отдаёт метрики на `http://backend:8080/actuator/prometheus`. **Prometheus** скрапит этот endpoint; дашборды и запросы — в **Grafana** (источник данных Prometheus).

После `docker compose up` Grafana доступна по адресу из конфига Caddy (например `http://<хост>/grafana`). Логи смотреть в Grafana через Loki, метрики — через дашборды на базе Prometheus.

---

## Демо-данные

При `APP_SEED_DEMO_ENABLED=true` при старте выполняется `DataInitializer`: создаются пользователи, офферы, периоды и т.п. Пароль демо-пользователя задаётся через `APP_SEED_DEMO_USER_PASSWORD`.

---

## Связь с остальным проектом (Docker)

- **Frontend:** в Docker за Caddy; браузер ходит на один хост, Caddy проксирует `/api/*` на сервис `backend:8080`.
- **Backend** в compose публикует порт `8081:8080` — с хоста доступ по `http://localhost:8081`.
- **ML-сервис (model-service):** в Docker backend обращается по `http://model-service:8000`; при недоступности — random fallback для рекомендаций.
- Общий обзор, команды и доменная модель: корневой `AGENTS.md` и `docs/domain-model.md`.

Этот README — путеводитель по backend: структура, API, конфигурация и инварианты. Детали контрактов смотри в Swagger и в `docs/openapi-draft.yaml` в корне репозитория.
