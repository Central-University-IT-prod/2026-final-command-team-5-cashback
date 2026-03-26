# ML-сервис (ModelsTrain)

Сервис машинного обучения для персонализированного кешбека: ранжирование рекомендаций и предсказание ожидаемого кешбека по бюджету клиента.

## Задачи ML

1. **Рекомендации (top-K)** — ранжирование кандидатов кешбеков для клиента (стэкинг: CatBoost/XGBoost/LightGBM + мета-модель). Backend запрашивает топ-5 через `POST /v1/cashbacks/recommendations`.
2. **Предсказание бюджета** — оценка ожидаемого кешбека по паре (клиент, категория) для фильтрации по `budget_per_client` (регрессия + опционально классификатор «ненулевой кешбек»).

## Как устроена рекомендательная система

- **Вход**: пары (клиент, категория кешбека) — кандидаты для ранжирования. Для клиентов с историей пары обогащаются из `reference_merged.csv` (фичи по клиенту и месяцу).
- **Фичи**: числовые (`feature_num`) и категориальные (`feature_cat`) — препроцессор (например, one-hot) превращает их в матрицу для базовых моделей.
- **Стэкинг**:
  1. Базовые модели (CatBoost, XGBoost, LightGBM и/или линейные — logreg, ridge) выдают вероятности релевантности пары (клиент, категория).
  2. Эти вероятности подаются как мета-признаки в **мета-модель** (например, логистическая регрессия), которая даёт итоговый скор.
- **Ранжирование**: кандидаты сортируются по скору; при необходимости применяется фильтр по бюджету (модель предсказания ожидаемого кешбека), затем возвращается top-K категорий.
- **Интерпретация**: для выдачи можно запросить вклад фичей в скор (feature contributions) по линейным базовым моделям — в API это `per_category_feature_importance`.

## Текущие метрики

Значения после последнего `dvc repro` (источник: `dvc metrics show`).

### Рекомендации (`artifacts/cashback_reco_metrics.json`)

| Метрика | Значение |
|---------|----------|
| ROC AUC (мета-модель) | 0.736 |
| NDCG@3 | 0.325 |
| Hit Rate@3 | 0.571 |
| MAP@3 | 0.260 |
| Размер тестовой выборки | 147 625 |

### Бюджетный предиктор (`artifacts/client_budget_predictor_metadata.json`)

| Метрика | Значение |
|---------|----------|
| MAE (все строки валидации с фичами) | 172.15 |
| MAE (только строки с ненулевым целевым кешбеком) | 270.31 |
| Тип модели | stacking_regressor |

Целевая переменная на валидации: `cashback_approx = gmv * category_rate_from_cb_csv`. Валидационная выборка: `data/validate_data/validate.csv`.

## Стек

- **Python** 3.12  
- **API**: FastAPI, uvicorn  
- **Модели**: CatBoost, XGBoost, LightGBM, scikit-learn  
- **Данные**: pandas, joblib (артефакты)  
- **Pipeline**: DVC  

## Структура

```
ModelsTrain/
├── service/
│   └── main.py          # FastAPI-сервис (порт 8000)
├── scripts/             # Скрипты подготовки данных и утилиты
│   ├── build_reference_merged.py
│   ├── mean_score_by_category.py
│   └── ...
├── data/                # Входные данные и reference
│   ├── cb.csv
│   ├── dano.xlsx
│   └── reference_merged.csv   # результат build_reference_merged
├── artifacts/           # Обученные бандлы и метрики
│   ├── cashback_reco_bundle.joblib
│   ├── cashback_reco_metadata.json
│   ├── category_rate_map.csv
│   ├── client_budget_predictor_bundle.joblib
│   └── client_budget_predictor_metadata.json
├── use.py               # Загрузка бандла и score_pairs для рекомендаций
├── model_wrappers.py    # CatBoostDFRegressor, LoggedRegressor для joblib
├── train_cashback_reco.txt
├── train_client_budget_predictor.py
├── dvc.yaml
├── requirements.txt     # Обучение (ноутбуки, DVC)
├── requirements-service.txt  # Только inference/API
└── Dockerfile
```

## Запуск сервиса

### Локально

Нужны артефакты в `artifacts/` и данные в `data/` (см. раздел «Обучение и DVC»).

```bash
cd ModelsTrain
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-service.txt
pip install --no-deps catboost
# Скопировать артефакты или выполнить dvc pull / dvc repro
uvicorn service.main:app --host 0.0.0.0 --port 8000
```

Сервис будет доступен на **http://localhost:8000**.  
Документация API: **http://localhost:8000/docs**.

### Docker

Из корня репозитория (или из `ModelsTrain`):

```bash
docker build -t ml-service -f ModelsTrain/Dockerfile ModelsTrain
docker run -p 8000:8000 ml-service
```

В `docker-compose` сервис поднимается как `ml` на порту 8000.

## API

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/health` | Проверка работы и наличие бандлов/данных |
| POST | `/v1/cashbacks/recommendations` | Ранжированные рекомендации: список категорий + скоры + опционально предсказание ожидаемого кешбека и feature importance |
| POST | `/v1/cashbacks/list` | Только список категорий (top-K) из рекомендаций |
| GET | `/debug/input-for-user` | Отладка: какие фичи и данные подаются для заданного `client_id` и `month` |

Тело запроса рекомендаций (`/v1/cashbacks/recommendations`):

- `pairs` — список кандидатов (каждый объект с полями в т.ч. `party_rk`, `hcb_month`, `loyalty_cashback_category_nm`);
- `top_k` — сколько категорий вернуть (по умолчанию 10);
- `client_id`, `month` — опционально, для обогащения пар из reference.

Ответ: `cashbacks` (список категорий), `predictions`, `items` (все категории с score), `per_category_feature_importance`, а также `model_version` и `data_snapshot` для трассировки версии моделей и data snapshot на инференсе.

## Артефакты и данные

- **cashback_reco_bundle.joblib** — стэкинг-модель рекомендаций (preprocessor, base models, meta_model). Нужен для `/v1/cashbacks/recommendations` и `/v1/cashbacks/list`.
- **client_budget_predictor_bundle.joblib** — модель предсказания ожидаемого кешбека (фичи, регрессор, опционально классификатор). Используется для фильтра по бюджету в рекомендациях.
- **data/reference_merged.csv** (или **data/cb.csv**) — reference для обогащения пар (клиент, месяц, категория). Нужен для контекстных фичей и для клиентов с историей.

Без этих артефактов `/health` и эндпоинты рекомендаций падают при старте/запросе.

---

## category_mean_scores.csv: single source of truth

`category_mean_scores.csv` генерируется скриптом:

- `ModelsTrain/scripts/mean_score_by_category.py`

Путь по умолчанию:

- `backend/src/main/resources/ml/category_mean_scores.csv`

Backend читает файл из classpath (`resources/ml/category_mean_scores.csv`) для эндпоинта:

- `GET /api/v1/admin/cashbacks/category-mean-scores`

### Регенерация

Из корня репозитория:

```bash
python ModelsTrain/scripts/mean_score_by_category.py
```

Свой путь вывода:

```bash
python ModelsTrain/scripts/mean_score_by_category.py --output "path/to/category_mean_scores.csv"
```

После регенерации перезапустите backend, чтобы подхватить обновлённый ресурс.

---

## Обучение и DVC

В этой директории настроен DVC-пайплайн: сырые данные → reference → обученные бандлы рекомендаций и бюджетного предиктора.

### EDA

- **`eda_cashback.ipynb`** — исследовательский анализ данных для рекомендательной модели и бюджетного предиктора:
  - загрузка и объединение `cb.csv`, `dano.xlsx`, `data/validate_data/validate.csv` (с исключением validate-ключей из train);
  - анализ пропусков, распределений таргетов (`cashback`, `active_flg`) и ключевых фичей (`offer_score`, `gmv_prev_3m`, lifestyle, soc_dem, mb_session и др.);
  - срезы по категориям кешбэка и демографии, временная динамика и матрица корреляций числовых признаков с таргетом.

**Запуск пайплайна (из корня репозитория):**
```bash
cd ModelsTrain
dvc repro
```

### Зависимости

- Python venv с зависимостями из `ModelsTrain/requirements.txt`
- В venv установлены `dvc` и `jupyter`:

```bash
cd ModelsTrain
.venv\Scripts\pip install dvc jupyter
```

Инициализация DVC (один раз из корня репозитория):

```bash
cd cashback
dvc init
git add .dvc .dvcignore
```

### Этапы (см. `ModelsTrain/dvc.yaml`)

| Stage | Описание | Выходы |
|-------|----------|--------|
| `build_reference_merged` | cb.csv + dano.xlsx → feature engineering | `data/reference_merged.csv` |
| `train_cashback_reco` | Обучение модели рекомендаций | `artifacts/cashback_reco_bundle.joblib`, `cashback_reco_metadata.json`, `category_rate_map.csv`; метрики: `cashback_reco_metrics.json` |
| `train_client_budget_predictor` | Обучение бюджетного предиктора | `artifacts/client_budget_predictor_bundle.joblib`; метрики: `client_budget_predictor_metadata.json` |

### Запуск пайплайна

Из корня репозитория:

```bash
cd ModelsTrain
dvc repro
```

Это пересоберёт reference, переобучит рекомендации и бюджетный предиктор при изменении входов.

### Синхронизация скриптов из ноутбуков

Если логика в ноутбуках изменилась:

```bash
cd ModelsTrain
.venv\Scripts\jupyter nbconvert --to script cashback_models.ipynb --output train_cashback_reco
.venv\Scripts\jupyter nbconvert --to script client_budget_predictor_train_pipe.ipynb --output train_client_budget_predictor
```

Затем снова выполните `dvc repro`.

### Метрики и эксперименты

- Текущие метрики по всем этапам:

```bash
cd ModelsTrain
dvc metrics show
```

- Сравнение с предыдущим коммитом:

```bash
dvc metrics diff HEAD~1
```

- Запуск эксперимента (без перезаписи рабочих метрик):

```bash
dvc exp run
dvc exp show
```

Эксперименты привязывают метрики из `artifacts/cashback_reco_metrics.json` и `artifacts/client_budget_predictor_metadata.json` к версиям кода/данных.
