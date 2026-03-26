#!/usr/bin/env python
# coding: utf-8

# In[ ]:


# Budget predictor train pipeline
# Задача: предсказать траты по кэшбэку для конкретного клиента

from __future__ import annotations

import time
import warnings
warnings.filterwarnings("ignore")

from pathlib import Path
import numpy as np
import pandas as pd

from sklearn.metrics import mean_absolute_error
from sklearn.base import BaseEstimator, RegressorMixin, clone
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler, OrdinalEncoder
from sklearn.impute import SimpleImputer
from sklearn.ensemble import StackingRegressor, HistGradientBoostingRegressor
from sklearn.linear_model import Ridge, ElasticNet

from catboost import CatBoostRegressor

DATA_DIR = Path("data")
CB_PATH = DATA_DIR / "cb.csv"
DANO_PATH = DATA_DIR / "dano.xlsx"
VALIDATE_PATH = DATA_DIR / "validate_data" / "validate.csv"
CATEGORY_RATE_ARTIFACT_PATH = Path("artifacts") / "category_rate_map.csv"

assert CB_PATH.exists(), f"Missing file: {CB_PATH}"
assert DANO_PATH.exists(), f"Missing file: {DANO_PATH}"
assert VALIDATE_PATH.exists(), f"Missing file: {VALIDATE_PATH}"

RANDOM_STATE = 42

print("Files:")
print("-", CB_PATH)
print("-", DANO_PATH)
print("-", VALIDATE_PATH)


# In[ ]:


# 1) Load and merge datasets (cb + dano) + validate + category rates
# По аналогии с cashback_models.ipynb: объединяем cb и dano по клиенту и месяцу

t0 = time.perf_counter()
cb = pd.read_csv(CB_PATH)
print(f"  [Load] cb.csv: {time.perf_counter() - t0:.2f}s")

t0 = time.perf_counter()
dano = pd.read_excel(DANO_PATH)
print(f"  [Load] dano.xlsx: {time.perf_counter() - t0:.2f}s")

t0 = time.perf_counter()
validate = pd.read_csv(VALIDATE_PATH)
print(f"  [Load] validate.csv: {time.perf_counter() - t0:.2f}s")

t0 = time.perf_counter()
cb["hcb_month"] = pd.to_datetime(cb["hcb_month"], errors="coerce")
dano["hcb_month"] = pd.to_datetime(dano["hcb_month"], errors="coerce")
validate["hcb_month"] = pd.to_datetime(validate["hcb_month"], errors="coerce")

cb["party_rk"] = pd.to_numeric(cb["party_rk"], errors="coerce")
dano["client_id"] = pd.to_numeric(dano["client_id"], errors="coerce")
validate["party_rk"] = pd.to_numeric(validate["party_rk"], errors="coerce")
validate["gmv"] = pd.to_numeric(validate["gmv"], errors="coerce").fillna(0.0)

# Validate-ключи: исключаем их из расчёта rate, чтобы тестовая метрика не ликла.
validate_clean = validate.dropna(subset=["party_rk", "hcb_month"]).copy()
validate_clean["_valid_key"] = (
    validate_clean["party_rk"].astype("int64").astype(str)
    + "|"
    + validate_clean["hcb_month"].dt.strftime("%Y-%m-%d")
)
valid_keys = set(validate_clean["_valid_key"].unique())

# Справочник ставок только по TRAIN (без validate): median(cashback/gmv) по cb с gmv > 0.
cb_rate_base = cb.copy()
cb_rate_base["gmv"] = pd.to_numeric(cb_rate_base["gmv"], errors="coerce")
cb_rate_base["cashback"] = pd.to_numeric(cb_rate_base["cashback"], errors="coerce")
cb_rate_base = cb_rate_base[cb_rate_base["gmv"] > 0].copy()
cb_rate_base["_valid_key"] = (
    cb_rate_base["party_rk"].astype("Int64").astype(str)
    + "|"
    + pd.to_datetime(cb_rate_base["hcb_month"], errors="coerce").dt.strftime("%Y-%m-%d")
)
cb_rate_base = cb_rate_base[~cb_rate_base["_valid_key"].isin(valid_keys)].copy()
cb_rate_base["rate"] = (cb_rate_base["cashback"] / cb_rate_base["gmv"]).replace([np.inf, -np.inf], np.nan)
category_rate_df = (
    cb_rate_base.dropna(subset=["loyalty_cashback_category_nm", "rate"])
    .groupby("loyalty_cashback_category_nm", as_index=False)["rate"]
    .median()
)
category_rate_map = dict(zip(category_rate_df["loyalty_cashback_category_nm"], category_rate_df["rate"]))

CATEGORY_RATE_ARTIFACT_PATH.parent.mkdir(parents=True, exist_ok=True)
category_rate_df.to_csv(CATEGORY_RATE_ARTIFACT_PATH, index=False)

merged = cb.merge(
    dano,
    left_on=["party_rk", "hcb_month"],
    right_on=["client_id", "hcb_month"],
    how="left",
    suffixes=("_cb", "_dano"),
)
print(f"  [Preprocess] datetime + merge + category rates: {time.perf_counter() - t0:.2f}s")

print("cb shape:", cb.shape)
print("dano shape:", dano.shape)
print("validate shape:", validate.shape)
print("merged shape:", merged.shape)
print("merged columns:", len(merged.columns))
print("Saved rate dictionary:", CATEGORY_RATE_ARTIFACT_PATH)


# In[ ]:


# 2) Target definition and feature set (без утечек)
# Таргет: cashback из cb.csv — сумма кэшбэка по клиенту/месяцу/категории.
# Признаки: только то, что известно ДО целевого месяца (без ликов).

t_cell = time.perf_counter()

TARGET_COL = "cashback"
KEY_COLS = ["party_rk", "hcb_month", "loyalty_cashback_category_nm"]

# validate ключи для полного исключения из train
validate = validate.dropna(subset=["party_rk", "hcb_month", "loyalty_cashback_category_nm"]).copy()
validate["_valid_key"] = (
    validate["party_rk"].astype("int64").astype(str)
    + "|"
    + validate["hcb_month"].dt.strftime("%Y-%m-%d")
)
valid_keys = set(validate["_valid_key"].unique())

t0 = time.perf_counter()
work_all = merged.copy()
work_all[TARGET_COL] = pd.to_numeric(work_all[TARGET_COL], errors="coerce").fillna(0.0)
work_all[TARGET_COL] = work_all[TARGET_COL].clip(lower=0.0)
work_all["target_nonzero"] = (work_all[TARGET_COL] > 0).astype(int)
work_all["_valid_key"] = (
    work_all["party_rk"].astype("Int64").astype(str)
    + "|"
    + pd.to_datetime(work_all["hcb_month"], errors="coerce").dt.strftime("%Y-%m-%d")
)
work = work_all[~work_all["_valid_key"].isin(valid_keys)].copy()
print(f"  [Preprocess] target + exclude validate keys from train: {time.perf_counter() - t0:.2f}s")

# Признаки БЕЗ ЛИКОВ: только прошлые периоды и параметры оффера.
# Не используем: gmv_month, gmv, order_cnt, order_flg, active_flg, cashback_amt (исходы целевого месяца).
num_features = [
    "offer_score",
    "gmv_prev_3m",
    "num_trnx_prev_3m",
    "hcash_cashback_prev_3m",
    "gmv_with_cb_prev_3m",
    "cb_percent",
    "lifestyle___super_cnt_30",
    "lifestyle___super_cnt_90",
    "lifestyle___super_sum_30",
    "lifestyle___super_sum_90",
    "lifestyle___super_last_order_days_ago",
    "mb_session___cnt_90",
    "mb_session___duration_sec_sum_90",
    "mb_session___min_days_ago",
]

# Категориальные (известны до месяца: категория оффера, демография)
cat_features = [
    "loyalty_cashback_category_nm",
    "soc_dem___gender_cd",
    "soc_dem___age_bucket",
    "soc_dem___income_bucket",
]

feature_cols = [c for c in num_features + cat_features if c in work.columns]
cat_features = [c for c in cat_features if c in feature_cols]
num_features = [c for c in num_features if c in feature_cols]

t0 = time.perf_counter()
work = work.dropna(subset=["party_rk", "hcb_month"]).copy()
work = work.sort_values(["hcb_month", "party_rk"]).reset_index(drop=True)
print(f"  [Preprocess] dropna + sort: {time.perf_counter() - t0:.2f}s")

# Предрасчет статистик для стабильной импутации в train/inference
t0 = time.perf_counter()
for col in num_features:
    work[col] = pd.to_numeric(work[col], errors="coerce")
num_fill_values = work[num_features].median(numeric_only=True).to_dict() if len(num_features) > 0 else {}
print(f"  [Preprocess] num_features to_numeric + median: {time.perf_counter() - t0:.2f}s")

t0 = time.perf_counter()
for col in cat_features:
    work[col] = work[col].astype("string").fillna("MISSING").astype(str)
print(f"  [Preprocess] cat_features fill MISSING: {time.perf_counter() - t0:.2f}s")


def prepare_features(df_in: pd.DataFrame) -> pd.DataFrame:
    x = df_in[feature_cols].copy()

    if len(num_features) > 0:
        for col in num_features:
            x[col] = pd.to_numeric(x[col], errors="coerce")
        x[num_features] = x[num_features].fillna(num_fill_values).fillna(0.0)

    for col in cat_features:
        # CatBoost требует string/int в cat_features, без NaN
        x[col] = x[col].astype("string").fillna("MISSING").astype(str)

    return x


print("Target:", TARGET_COL)
print("Target non-null share:", work[TARGET_COL].notna().mean())
print("Target zero share:", (work[TARGET_COL] == 0).mean().round(4))
print("Num features:", len(feature_cols))
print(feature_cols)
print("Train rows after validate exclusion:", len(work))
print(f"  [Cell total] {time.perf_counter() - t_cell:.2f}s")


# In[ ]:


# 3) Train split + test = validate.csv

t_cell = time.perf_counter()

train_df = work.copy()
print(f"  [Split] train (all non-validate keys): {time.perf_counter() - t_cell:.2f}s")

t0 = time.perf_counter()
X_train = prepare_features(train_df)
print(f"  [Preprocess] prepare_features(train): {time.perf_counter() - t0:.2f}s")

# Для модели величины учим только по ненулевым кейсам
train_nonzero = train_df["target_nonzero"] == 1
X_train_reg = X_train.loc[train_nonzero]
y_reg_train = np.log1p(train_df.loc[train_nonzero, TARGET_COL])

# Тестовые строки = validate.csv; join с merged для получения тех же фичей.
validate_test = validate[["party_rk", "hcb_month", "loyalty_cashback_category_nm", "gmv"]].copy()
validate_test = validate_test.rename(columns={"gmv": "gmv_validate"})

work_all_eval = work_all.copy()
work_all_eval = work_all_eval.drop(columns=[c for c in ["_valid_key"] if c in work_all_eval.columns])

eval_df = validate_test.merge(
    work_all_eval,
    on=["party_rk", "hcb_month", "loyalty_cashback_category_nm"],
    how="left",
    suffixes=("", "_src"),
)

# Истина для budget-test: cashback_approx = gmv * rate (rate из cb.csv).
eval_df["rate"] = eval_df["loyalty_cashback_category_nm"].map(category_rate_map).fillna(0.0)
eval_df["cashback_approx"] = pd.to_numeric(eval_df["gmv_validate"], errors="coerce").fillna(0.0) * eval_df["rate"]

feature_available_mask = eval_df[feature_cols].notna().any(axis=1)
eval_df_model = eval_df.loc[feature_available_mask].copy()

t0 = time.perf_counter()
X_eval = prepare_features(eval_df_model)
print(f"  [Preprocess] prepare_features(validate test): {time.perf_counter() - t0:.2f}s")

print("train:", train_df.shape)
print("validate total rows:", validate_test.shape[0])
print("validate rows with available features:", eval_df_model.shape[0])
print("test set = data/validate_data/validate.csv")
print(f"  [Cell total] {time.perf_counter() - t_cell:.2f}s")


# In[ ]:


# 4) Train stacking ensemble: бустинги + линейные (cashback > 0)
# База: CatBoost + HistGB + Ridge + ElasticNet. Мета-уровень: Ridge.

t_cell = time.perf_counter()

TRAIN_VERBOSE = True
STACK_CV = 3
CATBOOST_VERBOSE_EVERY = 100


class LoggedRegressor(RegressorMixin, BaseEstimator):
    _estimator_type = "regressor"

    def __init__(self, name, estimator, enabled=True):
        self.name = name
        self.estimator = estimator
        self.enabled = enabled

    def fit(self, X, y):
        if self.enabled:
            print(f"  [Fit:{self.name}] start | rows={len(X)}")
        t0 = time.perf_counter()
        self.model_ = clone(self.estimator)
        self.model_.fit(X, y)
        if self.enabled:
            print(f"  [Fit:{self.name}] done in {time.perf_counter() - t0:.2f}s")
        return self

    def predict(self, X):
        return self.model_.predict(X)


class CatBoostDFRegressor(RegressorMixin, BaseEstimator):
    _estimator_type = "regressor"

    def __init__(self, cat_features, random_state=42, enabled=True, verbose_every=100):
        self.cat_features = tuple(cat_features)
        self.random_state = random_state
        self.enabled = enabled
        self.verbose_every = verbose_every

    def fit(self, X, y):
        if self.enabled:
            print(f"  [Fit:catboost] start | rows={len(X)}")
        t0 = time.perf_counter()
        self.model_ = CatBoostRegressor(
            loss_function="MAE",
            random_seed=self.random_state,
            verbose=self.verbose_every if self.enabled else False,
        )
        self.model_.fit(X, y, cat_features=list(self.cat_features))
        if self.enabled:
            print(f"  [Fit:catboost] done in {time.perf_counter() - t0:.2f}s")
        return self

    def predict(self, X):
        return self.model_.predict(X)


linear_preprocessor = ColumnTransformer(
    transformers=[
        (
            "num",
            Pipeline(
                steps=[
                    ("imputer", SimpleImputer(strategy="median")),
                    ("scaler", StandardScaler()),
                ]
            ),
            num_features,
        ),
        (
            "cat",
            OneHotEncoder(handle_unknown="ignore", sparse_output=True),
            cat_features,
        ),
    ],
    remainder="drop",
)

tree_preprocessor = ColumnTransformer(
    transformers=[
        ("num", SimpleImputer(strategy="median"), num_features),
        (
            "cat",
            Pipeline(
                steps=[
                    ("imputer", SimpleImputer(strategy="most_frequent")),
                    (
                        "ordinal",
                        OrdinalEncoder(
                            handle_unknown="use_encoded_value",
                            unknown_value=-1,
                        ),
                    ),
                ]
            ),
            cat_features,
        ),
    ],
    remainder="drop",
)

base_estimators = [
    (
        "catboost",
        CatBoostDFRegressor(
            cat_features=cat_features,
            random_state=RANDOM_STATE,
            enabled=TRAIN_VERBOSE,
            verbose_every=CATBOOST_VERBOSE_EVERY,
        ),
    ),
    (
        "histgb",
        LoggedRegressor(
            "histgb",
            Pipeline(
                steps=[
                    ("prep", tree_preprocessor),
                    (
                        "model",
                        HistGradientBoostingRegressor(
                            loss="absolute_error",
                            learning_rate=0.05,
                            max_depth=8,
                            max_iter=400,
                            random_state=RANDOM_STATE,
                        ),
                    ),
                ]
            ),
            enabled=TRAIN_VERBOSE,
        ),
    ),
    (
        "ridge",
        LoggedRegressor(
            "ridge",
            Pipeline(
                steps=[
                    ("prep", linear_preprocessor),
                    ("model", Ridge(alpha=2.0)),
                ]
            ),
            enabled=TRAIN_VERBOSE,
        ),
    ),
    (
        "elastic",
        LoggedRegressor(
            "elastic",
            Pipeline(
                steps=[
                    ("prep", linear_preprocessor),
                    ("model", ElasticNet(alpha=0.002, l1_ratio=0.15, max_iter=5000, random_state=RANDOM_STATE)),
                ]
            ),
            enabled=TRAIN_VERBOSE,
        ),
    ),
]

final_estimator = LoggedRegressor(
    "meta_ridge",
    Ridge(alpha=1.0),
    enabled=TRAIN_VERBOSE,
)

reg_stack = StackingRegressor(
    estimators=base_estimators,
    final_estimator=final_estimator,
    cv=STACK_CV,
    n_jobs=-1,
    passthrough=False,
)

t0 = time.perf_counter()
print(f"  [Train] reg_stack.fit start | cv={STACK_CV} | rows={len(X_train_reg)}")
reg_stack.fit(X_train_reg, y_reg_train)
print(f"  [Train] reg_stack.fit done in {time.perf_counter() - t0:.2f}s")


# In[ ]:


# Совместимость с остальными ячейками ноутбука
reg_amount = reg_stack

# Test = validate.csv, истинный cashback аппроксимируется как gmv * category_rate
t0 = time.perf_counter()
if len(X_eval) > 0:
    pred_eval = np.expm1(reg_stack.predict(X_eval)).clip(min=0)
    eval_df_model = eval_df_model.copy()
    eval_df_model["pred_expected_cashback"] = pred_eval

    y_eval_true = pd.to_numeric(eval_df_model["cashback_approx"], errors="coerce").fillna(0.0).to_numpy()
    mae_test_all = mean_absolute_error(y_eval_true, pred_eval)

    nz_mask = y_eval_true > 0
    mae_test_nonzero = mean_absolute_error(y_eval_true[nz_mask], pred_eval[nz_mask]) if nz_mask.any() else np.nan
else:
    mae_test_all = np.nan
    mae_test_nonzero = np.nan
print(f"  [Eval] test=validate (predict + MAE): {time.perf_counter() - t0:.2f}s")

print("Test set = data/validate_data/validate.csv")
print("Ground truth on test: cashback_approx = gmv * rate(category), rate from cb.csv")
print(f"MAE (amount | cashback_approx > 0): {mae_test_nonzero:.4f}")
print("Base estimators:", [name for name, _ in base_estimators])
print(f"  [Cell total] {time.perf_counter() - t_cell:.2f}s")


# In[ ]:


# Среднее арифметическое по ненулевым кэшбэкам от отношения MAE к величине кэшбэка
# Формула: mean( MAE_global / cashback_approx ) по всем строкам, где cashback_approx > 0
if "eval_df_model" in dir() and "mae_test_nonzero" in dir() and "cashback_approx" in eval_df_model.columns:
    y_true = pd.to_numeric(eval_df_model["cashback_approx"], errors="coerce").fillna(0.0).to_numpy()
    nz = y_true > 0
    if nz.any():
        mean_cb = float(np.mean(y_true[nz]))
        print(f"MAE (amount | cashback_approx > 0): {mae_test_nonzero:.4f}")
        print(f"  → MAE / средний = {mae_test_nonzero / mean_cb:.2f}")
    else:
        print("Нет строк с cashback_approx > 0 на тесте.")
else:
    print("Сначала выполните ячейку валидации (train + test MAE).")


# In[ ]:


# 4.1) Save trained model and preprocessing artifacts

import joblib
import json

t_cell = time.perf_counter()

ARTIFACTS_DIR = Path("artifacts")
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

bundle = {
    "reg_amount": reg_amount,
    "reg_stack": reg_stack,
    "feature_cols": feature_cols,
    "cat_features": cat_features,
    "num_features": num_features,
    "num_fill_values": num_fill_values,
    "TARGET_COL": TARGET_COL,
    "KEY_COLS": KEY_COLS,
    "base_estimators": [name for name, _ in base_estimators],
    "category_rate_artifact": str(CATEGORY_RATE_ARTIFACT_PATH),
}

t0 = time.perf_counter()
bundle_path = ARTIFACTS_DIR / "client_budget_predictor_bundle.joblib"
joblib.dump(bundle, bundle_path)
print(f"  [Save] joblib.dump(bundle): {time.perf_counter() - t0:.2f}s")

meta = {
    "model_type": "stacking_regressor",
    "base_estimators": [name for name, _ in base_estimators],
    "test_set": str(VALIDATE_PATH),
    "test_ground_truth": "cashback_approx = gmv * category_rate_from_cb_csv",
    "mae_amount_all_validate_rows_with_features": float(mae_test_all) if not np.isnan(mae_test_all) else None,
    "mae_amount_if_nonzero_validate": float(mae_test_nonzero) if not np.isnan(mae_test_nonzero) else None,
    "feature_cols": feature_cols,
}
t0 = time.perf_counter()
meta_path = ARTIFACTS_DIR / "client_budget_predictor_metadata.json"
meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"  [Save] metadata.json: {time.perf_counter() - t0:.2f}s")

print("Saved model bundle:", bundle_path)
print("Saved metadata:", meta_path)
print(f"  [Cell total] {time.perf_counter() - t_cell:.2f}s")


# In[ ]:


# 5) Inference helpers for specific client
# Модель предсказывает только сумму при ненулевом кэшбэке; p_nonzero не оценивается.

def score_rows(df_rows: pd.DataFrame) -> pd.DataFrame:
    x = prepare_features(df_rows)
    pred_amount = np.expm1(reg_amount.predict(x)).clip(min=0)

    out = df_rows.copy()
    out["pred_cashback_if_nonzero"] = pred_amount
    out["pred_expected_cashback"] = pred_amount
    return out


def predict_client_cashback(
    client_id: int,
    hcb_month: str | None = None,
    top_n: int = 10,
) -> pd.DataFrame:
    """
    Прогноз суммы кэшбэка по офферам (модель обучена только на cashback > 0).
    """
    df = work[work["party_rk"] == client_id].copy()
    if hcb_month is not None:
        month_ts = pd.to_datetime(hcb_month)
        df = df[df["hcb_month"] == month_ts]

    if df.empty:
        return pd.DataFrame(columns=KEY_COLS + ["pred_cashback_if_nonzero", "pred_expected_cashback"])

    scored = score_rows(df)
    cols = KEY_COLS + ["offer_score", "pred_cashback_if_nonzero", "pred_expected_cashback"]
    cols = [c for c in cols if c in scored.columns]

    return scored[cols].sort_values("pred_expected_cashback", ascending=False).head(top_n).reset_index(drop=True)


# In[ ]:


# 6) Example usage
# Подставьте нужного клиента и месяц

CLIENT_ID = int(work["party_rk"].dropna().iloc[0])
MONTH = None  # например: "2027-07-01"

t0 = time.perf_counter()
client_pred = predict_client_cashback(client_id=CLIENT_ID, hcb_month=MONTH, top_n=15)
print(f"  [Inference] predict_client_cashback: {time.perf_counter() - t0:.2f}s")
print("Client:", CLIENT_ID)
print("Rows:", len(client_pred))
client_pred.head(15)


# In[ ]:


# 7) Optional: export predictions for all client-month-category rows

t_cell = time.perf_counter()

t0 = time.perf_counter()
all_scored = score_rows(work)
print(f"  [Inference] score_rows(work) full dataset: {time.perf_counter() - t0:.2f}s")
export_cols = [
    "party_rk",
    "hcb_month",
    "loyalty_cashback_category_nm",
    "offer_score",
    "pred_expected_cashback",
    "pred_cashback_if_nonzero",
    "cashback",
]
export_cols = [c for c in export_cols if c in all_scored.columns]

t0 = time.perf_counter()
out_path = Path("artifacts") / "client_cashback_expected_predictions.csv"
out_path.parent.mkdir(parents=True, exist_ok=True)
all_scored[export_cols].to_csv(out_path, index=False)
print(f"  [Export] to_csv: {time.perf_counter() - t0:.2f}s")

print("Saved:", out_path)
print("Shape:", all_scored.shape)
print(f"  [Cell total] {time.perf_counter() - t_cell:.2f}s")


# In[ ]:


#comment for upd commit message

