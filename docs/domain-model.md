# Personalized Cashback: текущее состояние реализации

## Ключевая идея

- Система cashback-only, без кредитного домена.
- Основной сценарий: `recommend -> select -> spend -> progress`.
- Во всех client endpoints идентичность клиента берется из JWT, а не из `clientId` в query/body.
- Recommendation sessions сохраняются в PostgreSQL через `recommendation_sessions`, а не в памяти.

## Как сейчас работает recommendation logic

Текущее поведение гибридное:
- если у клиента есть признаки, необходимые ML-сервису, бэкенд запрашивает ранжированные рекомендации у модели;
- если модель недоступна или не возвращает полезный результат, бэкенд откатывается в random fallback (`stub-random-v1`);
- при этом внешний MVP-контракт не меняется: до 5 офферов, лимит выбора 3, сохраненный `recommendationSessionId`.

Важное уточнение:
- публичный admin API сейчас не предоставляет endpoint для on-demand генерации предикта процента кешбэка;
- при этом в домене есть `cashback_percent_predictions`, и admin create/update flow может ссылаться на уже существующий prediction ID.

## Основные таблицы

- `users` - учетные записи с ролями `ADMIN | USER`.
- `cashbacks` - определения кешбэк-офферов с диапазоном процентов, статусом и периодом.
- `cashback_budgets` - бюджет на период и состояние бюджета.
- `cashback_stats` - агрегированная статистика по периоду.
- `cashback_percent_predictions` - сохраненная история предиктов.
- `recommendation_sessions` - сохраненный snapshot top-5 для клиента и периода.
- `client_cashback_selections` - выбранные офферы, pinned `recommendationSessionId`, pinned `selected_cashback_percent`.
- `cashback_spend_events` - события трат по выбранным офферам.
- `client_cashback_progress` - прогресс по конкретному кешбэку.
- `client_total_progress` - суммарный клиентский прогресс за период.
- `audit_events` - аудит ключевых изменений.

## Бизнес-инварианты

- `GET /api/v1/cashbacks` возвращает не более 5 офферов.
- `POST /api/v1/cashbacks/selection` принимает не более 3 уникальных `cashbackIds`.
- Выбор валиден только для существующего `recommendationSessionId` того же пользователя и периода.
- Трата разрешена только по cashback со статусом `SELECTED`.
- Идемпотентность выбора и траты обеспечивается через `Idempotency-Key`.
- При `hardCap=true` трата отклоняется с `409`, если доступного бюджета не хватает.
- После траты бэкенд синхронно обновляет:
  - `cashback_spend_events`
  - `client_cashback_progress`
  - `client_total_progress`
  - `cashback_stats`
  - `cashback_budgets`
- Enum-значения в JSON следуют Java enum и возвращаются в uppercase.

## Фактический API-контракт

### Auth

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`

### Admin cashback

- `POST /api/v1/admin/cashbacks`
- `GET /api/v1/admin/cashbacks` (`period` optional, `status` optional)
- `GET /api/v1/admin/cashbacks/{cashbackId}`
- `PUT /api/v1/admin/cashbacks/{cashbackId}`
- `POST /api/v1/admin/cashbacks/{cashbackId}/status`
- `PUT /api/v1/admin/cashbacks/{cashbackId}/budget`
- `GET /api/v1/admin/cashbacks/{cashbackId}/stats` (`period` optional, fallback = `cashback.period`)

### Client cashback

- `GET /api/v1/cashbacks?period=YYYY-MM`
- `POST /api/v1/cashbacks/selection`
- `GET /api/v1/cashbacks/selection?period=YYYY-MM`
- `POST /api/v1/cashbacks/{cashbackId}/spend`
- `GET /api/v1/progress?period=YYYY-MM`

### Audit

- `GET /api/v1/audit/events?period=YYYY-MM[&entityType=...]`

## Что изменилось относительно ранних черновиков

- Recommendation ranking больше не является строго случайным во всех случаях; сначала делается попытка использовать model service.
- Публичного `POST /api/v1/admin/cashbacks/percent-prediction` endpoint в текущем backend нет.
- `clientId` больше не передается явно в client API.
- Runtime-ответ `NoOfferFallbackResponse` не используется; ошибки идут через единый API error format.
