## Project Overview

Personalized cashback MVP. Two roles: `USER` (client) and `ADMIN`. Core flow: `recommend → select → spend → progress`.

Two ML tasks:
1. Online top-5 cashback recommendations per client request
2. Cashback percent prediction for admin when creating offers

Currently ML is stubbed: top-5 random `ACTIVE` cashbacks, 10% recommendation.

## Architecture

```
frontend (React/Vite :8080) → Caddy proxy → backend (Spring Boot :8081)
                                                    ↓
                                         PostgreSQL + ML service (:8000)
```

- **frontend/** — React 18 + TypeScript + Vite + shadcn/ui + Tailwind
- **backend/** — Spring Boot 4 (Java 17) + Spring Security + JWT + JPA
- **ModelsTrain/** — Python/Flask ML service (port 8000)
- **caddy/** — reverse proxy config
- Docker Compose orchestrates all services

## Commands

### Frontend
```bash
cd frontend
npm run dev        # dev server on :8080 (proxies /api → :8081)
npm run lint       # ESLint
npm run build      # production build
npm run test       # Vitest
npm run test:watch
npx vitest run src/path/to/test.ts  # single test file
```

### Backend
```bash
cd backend
./gradlew bootRun          # run Spring Boot on :8081
./gradlew build            # compile & assemble
./gradlew test             # run all tests
./gradlew test --tests "com.backend.SomeTest"  # single test class
```

### API docs (when backend is running)
```bash
curl http://localhost:8081/v3/api-docs   # OpenAPI spec
# Swagger UI: http://localhost:8081/swagger-ui.html
```

### Full stack
```bash
cp .env.example .env   # configure env
docker compose up      # all services
```

## Frontend Code Rules

- Always use Tailwind — never inline `style` objects
- Always use React Query for data fetching
- Always use React Hook Form + Zod for forms
- Always validate server responses with Zod; show toast on validation error
- Use short API URLs: `/api/v1/cashbacks` not `http://localhost:8081/api/v1/cashbacks`
- TypeScript strict mode; double quotes; always semicolons; functional patterns
- **Run `npm run lint && npm run build` before committing — must pass with zero warnings**

## Backend Structure

```
backend/src/main/java/com/backend/
├── controller/        # HTTP endpoints
├── service/impl/      # Business logic
├── repository/        # Spring Data JPA
├── model/entity/      # JPA entities
├── model/dto/         # Request/response DTOs
├── config/            # Security, JWT, OpenAPI
└── data_init/         # Demo data seeding
```

## Frontend Structure

```
frontend/src/
├── pages/admin/       # Admin: dashboard, categories, periods, analytics
├── pages/client/      # Client: dashboard, selection, progress
├── components/ui/     # shadcn-ui wrappers
├── api/               # authApi, adminApi, clientApi, types (Zod schemas)
├── contexts/          # Auth, Theme
├── locales/           # i18n (i18next)
└── App.tsx            # Routing
```

## Critical Business Invariants

Do not break these:

1. `GET /cashbacks` returns at most **5** offers
2. Client can select at most **3** active offers per period
3. Selection must reference a valid `recommendation_session_id`
4. Spend is only allowed on a selected offer
5. Operations must be idempotent via `Idempotency-Key`
6. `hard_cap=true` → block spend when budget is exhausted
7. `cashback_percent_default` must be within `[cashback_percent_min, cashback_percent_max]`
8. After each spend, both per-offer and total client aggregates must be updated consistently
9. `clientId` in client endpoints comes from JWT — never from query/body params
10. Recommendation sessions stored in DB (not in-memory) — must survive restart

## Key Domain Entities

`Cashback`, `CashbackBudget`, `CashbackPercentPrediction`, `ClientFeatureSnapshot`, `RecommendationSession`, `ClientCashbackSelection`, `CashbackSpendEvent`, `ClientCashbackProgress`, `ClientTotalProgress`, `CashbackStats`, `AuditEvent`

Full domain model: `docs/domain-model.md`. API contract: `docs/openapi-draft.yaml`.

## Common Pitfalls

- Don't use static cashback percent — always use `selected_cashback_percent` from selection
- Don't allow selection without `recommendation_session_id`
- Don't update only per-offer progress — always update total progress too
- Don't rely on UI guards alone — all limits enforced server-side
- Don't mix "credit" terminology into cashback naming/entities
