from __future__ import annotations

import logging
import sys
from functools import lru_cache
from pathlib import Path
from typing import Any
import json

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger(__name__)

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from sklearn.base import BaseEstimator, RegressorMixin, clone

from use import get_feature_contributions, load_bundle as load_reco_bundle, score_pairs


# Классы из client_budget_predictor_train_pipe.ipynb: нужны для joblib.load(budget_bundle),
# т.к. бандл сохранён из ноутбука (__main__) и при загрузке под uvicorn ищет их в __main__.
class LoggedRegressor(RegressorMixin, BaseEstimator):
    _estimator_type = "regressor"

    def __init__(self, name: str, estimator: Any, enabled: bool = True) -> None:
        self.name = name
        self.estimator = estimator
        self.enabled = enabled

    def fit(self, X: Any, y: Any) -> "LoggedRegressor":
        self.model_ = clone(self.estimator)
        self.model_.fit(X, y)
        return self

    def predict(self, X: Any) -> Any:
        return self.model_.predict(X)

# Register custom classes so joblib can unpickle budget bundle saved from notebook (__main__)
import __main__
from model_wrappers import CatBoostDFRegressor, LoggedRegressor

setattr(__main__, "CatBoostDFRegressor", CatBoostDFRegressor)
setattr(__main__, "LoggedRegressor", LoggedRegressor)

from use import load_bundle as load_reco_bundle, score_pairs

class CatBoostDFRegressor(RegressorMixin, BaseEstimator):
    _estimator_type = "regressor"

    def __init__(
        self,
        cat_features: tuple[str, ...] | list[str],
        random_state: int = 42,
        enabled: bool = True,
        verbose_every: int = 100,
    ) -> None:
        self.cat_features = tuple(cat_features)
        self.random_state = random_state
        self.enabled = enabled
        self.verbose_every = verbose_every

    def fit(self, X: Any, y: Any) -> "CatBoostDFRegressor":
        self.model_ = CatBoostRegressor(
            loss_function="MAE",
            random_seed=self.random_state,
            verbose=self.verbose_every if self.enabled else False,
        )
        self.model_.fit(X, y, cat_features=list(self.cat_features))
        return self

    def predict(self, X: Any) -> Any:
        return self.model_.predict(X)


REFERENCE_DATA_PATH = Path("data") / "cb.csv"
REFERENCE_MERGED_PATH = Path("data") / "reference_merged.csv"
BUDGET_BUNDLE_PATH = Path("artifacts") / "client_budget_predictor_bundle.joblib"
RECO_METADATA_PATH = Path("artifacts") / "cashback_reco_metadata.json"
BUDGET_METADATA_PATH = Path("artifacts") / "client_budget_predictor_metadata.json"

# Масштаб для наглядности score в API (порядок ранжирования не меняется).
SCORE_SCALE = 1


class RecommendationsRequest(BaseModel):
    pairs: list[dict[str, Any]] = Field(
        ...,
        description=(
            "Candidate cashback rows in the same shape as use.py expects. "
            "Each row should include at least party_rk, hcb_month, loyalty_cashback_category_nm."
        ),
        min_length=1,
    )
    top_k: int = Field(default=10, ge=1, le=100)
    client_id: int | None = Field(default=None)
    month: str | None = Field(default=None, description="Month in format YYYY-MM-DD")


class CashbackPrediction(BaseModel):
    category: str
    score: float
    pred_expected_cashback: float | None = None


class CategoryScore(BaseModel):
    """Категория кешбека и скор рекомендательной модели."""

    category: str
    score: float


class FeatureContribution(BaseModel):
    """Вклад одной фичи в скор для пары (клиент, категория)."""

    feature: str
    contribution: float


class CategoryFeatureImportance(BaseModel):
    """Feature importance по одной категории из выдачи (пары клиент–категория)."""

    category: str
    feature_contributions: list[FeatureContribution] = Field(
        default_factory=list,
        description="Список (фича, вклад), отсортированный по абсолютному вкладу.",
    )


class RecommendationsResponse(BaseModel):
    cashbacks: list[str]
    predictions: list[CashbackPrediction]
    model_version: str = Field(
        default="unknown",
        description="Runtime version string for recommendation/budget models.",
    )
    data_snapshot: str = Field(
        default="unknown",
        description="Data snapshot used by runtime enrichment (reference dataset + timestamp).",
    )
    # Все кешбеки-кандидаты после скоринга и сортировки по score (без отсечки top_k и без бюджетного фильтра).
    items: list[CategoryScore] = Field(
        default_factory=list,
        description="Полный список всех кешбеков: (category, score) после скоринга и сортировки.",
    )
    # Для каждой категории из items — вклад фичей в скор (клиент–категория).
    per_category_feature_importance: list[CategoryFeatureImportance] = Field(
        default_factory=list,
        description="По каждой категории из выдачи — список (имя_фичи, вклад) для пары клиент–категория.",
    )


@lru_cache(maxsize=1)
def get_reco_bundle() -> dict[str, Any]:
    return load_reco_bundle()


def _register_budget_bundle_classes() -> None:
    """Регистрируем классы из ноутбука в __main__, чтобы joblib мог их найти при распаковке бандла."""
    main_mod = sys.modules["__main__"]
    main_mod.CatBoostDFRegressor = CatBoostDFRegressor  # type: ignore[attr-defined]
    main_mod.LoggedRegressor = LoggedRegressor  # type: ignore[attr-defined]


@lru_cache(maxsize=1)
def get_budget_bundle() -> dict[str, Any]:
    if not BUDGET_BUNDLE_PATH.exists():
        raise FileNotFoundError(f"Budget predictor bundle not found: {BUDGET_BUNDLE_PATH}")
    _register_budget_bundle_classes()
    return joblib.load(BUDGET_BUNDLE_PATH)


@lru_cache(maxsize=1)
def get_reference_df() -> pd.DataFrame:
    path = REFERENCE_MERGED_PATH if REFERENCE_MERGED_PATH.exists() else REFERENCE_DATA_PATH
    if not path.exists():
        raise FileNotFoundError(f"Reference dataset not found: {path}")
    reference_df = pd.read_csv(path)
    if "hcb_month" in reference_df.columns:
        reference_df["hcb_month"] = pd.to_datetime(reference_df["hcb_month"], errors="coerce")
    return reference_df


def _safe_read_json(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {}
    try:
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


@lru_cache(maxsize=1)
def get_runtime_info() -> dict[str, str]:
    reco_meta = _safe_read_json(RECO_METADATA_PATH)
    budget_meta = _safe_read_json(BUDGET_METADATA_PATH)
    reference_path = REFERENCE_MERGED_PATH if REFERENCE_MERGED_PATH.exists() else REFERENCE_DATA_PATH
    reference_ts = "missing"
    if reference_path.exists():
        reference_ts = str(int(reference_path.stat().st_mtime))
    reco_version = str(reco_meta.get("created_at") or reco_meta.get("bundle_path") or "unknown")
    budget_version = str(
        budget_meta.get("model_type")
        or budget_meta.get("created_at")
        or "unknown"
    )
    return {
        "model_version": f"reco={reco_version};budget={budget_version}",
        "data_snapshot": f"{reference_path.name}@{reference_ts}",
    }


def _build_client_enriched_pairs(pairs_df: pd.DataFrame, client_id: int, month: str) -> pd.DataFrame:
    reference_df = get_reference_df()
    client_rows = reference_df[reference_df["party_rk"] == client_id].copy()
    if client_rows.empty:
        # No historical rows in reference data for this client: fallback to payload as-is.
        return pairs_df

    month_dt = pd.to_datetime(month, errors="coerce")
    if pd.isna(month_dt):
        return pairs_df

    target_rows = client_rows[client_rows["hcb_month"] == month_dt].copy()
    if target_rows.empty:
        # Fallback to the latest available month for this client.
        latest_month = client_rows["hcb_month"].max()
        target_rows = client_rows[client_rows["hcb_month"] == latest_month].copy()

    if target_rows.empty:
        return pairs_df

    enriched_rows: list[dict[str, Any]] = []
    template_row = target_rows.iloc[0]
    for _, pair in pairs_df.iterrows():
        category = pair.get("loyalty_cashback_category_nm")
        matched = target_rows[target_rows["loyalty_cashback_category_nm"] == category]
        source_row = matched.iloc[0] if not matched.empty else template_row
        row = source_row.to_dict()
        pair_dict = pair.to_dict()
        for key, value in pair_dict.items():
            if pd.notna(value):
                row[key] = value
        row["party_rk"] = client_id
        row["hcb_month"] = month_dt
        row["loyalty_cashback_category_nm"] = category
        enriched_rows.append(row)

    return pd.DataFrame(enriched_rows)


# Контекстные фичи ранжирования: ранг/zscore в рамках набора кандидатов (client, month).
# В ноутбуке считаются по группе; на инференсе нужно пересчитать по текущему запросу,
# иначе все строки получают одно значение из template → одинаковые feature contributions.
_CM_BASE_COLS = ("offer_score", "cb_percent")


def _recompute_context_features(pairs_df: pd.DataFrame) -> pd.DataFrame:
    """Пересчитать *_cm_rank_pct, *_cm_gap_to_max, *_cm_zscore по группе (party_rk, hcb_month)."""
    if pairs_df.empty:
        return pairs_df
    group_cols = ["party_rk", "hcb_month"]
    for col in group_cols:
        if col not in pairs_df.columns:
            return pairs_df
    out = pairs_df.copy()
    for base_col in _CM_BASE_COLS:
        if base_col not in out.columns:
            out[base_col] = 0.0
    out["offer_score"] = pd.to_numeric(out["offer_score"], errors="coerce").fillna(0.0)
    out["cb_percent"] = pd.to_numeric(out["cb_percent"], errors="coerce").fillna(0.0)
    grp = out.groupby(group_cols, sort=False)
    for base_col in _CM_BASE_COLS:
        base = out[base_col].astype(np.float64)
        cm_max = grp[base_col].transform("max")
        cm_mean = grp[base_col].transform("mean")
        cm_std = grp[base_col].transform("std").fillna(0.0)
        out[f"{base_col}_cm_rank_pct"] = grp[base_col].rank(method="average", pct=True).astype(
            np.float32
        )
        out[f"{base_col}_cm_gap_to_max"] = (cm_max - base).astype(np.float32)
        out[f"{base_col}_cm_zscore"] = np.where(
            cm_std > 1e-8, (base - cm_mean) / cm_std, 0.0
        ).astype(np.float32)
    return out


def _predict_expected_cashback(rows_df: pd.DataFrame, bundle: dict[str, Any]) -> np.ndarray:
    feature_cols = bundle.get("feature_cols", [])
    num_features = bundle.get("num_features", [])
    cat_features = bundle.get("cat_features", [])
    num_fill_values = bundle.get("num_fill_values", {})
    reg_amount = bundle["reg_amount"]
    clf_nonzero = bundle.get("clf_nonzero")

    x = rows_df.copy()
    for col in feature_cols:
        if col not in x.columns:
            x[col] = np.nan

    if num_features:
        for col in num_features:
            x[col] = pd.to_numeric(x[col], errors="coerce")
        x[num_features] = x[num_features].fillna(num_fill_values).fillna(0.0)

    for col in cat_features:
        x[col] = x[col].astype("string").fillna("__MISSING__")

    x = x[feature_cols]
    amount_if_nonzero = np.expm1(reg_amount.predict(x)).clip(min=0)
    if clf_nonzero is None:
        return amount_if_nonzero

    p_nonzero = clf_nonzero.predict_proba(x)[:, 1]
    return p_nonzero * amount_if_nonzero


def _validation_stats_for_model_input(
    df: pd.DataFrame,
    required_features: list[str],
    *,
    max_missing_list: int = 20,
) -> dict[str, Any]:
    """
    Статистика валидации входа модели: какие фичи есть в df, какие заполняются 0/__MISSING__.
    Аналог логики scripts/validate_user_input.py для логирования при запросе.
    """
    present = [c for c in required_features if c in df.columns]
    missing = [c for c in required_features if c not in df.columns]
    return {
        "required_total": len(required_features),
        "present_count": len(present),
        "missing_count": len(missing),
        "missing_list_sample": missing[:max_missing_list],
    }


def _reco_validation_stats(pairs_df: pd.DataFrame, bundle: dict[str, Any]) -> dict[str, Any]:
    """Валидационная статистика для входа reco-модели (feature_num + feature_cat)."""
    feature_num = bundle.get("feature_num", [])
    feature_cat = bundle.get("feature_cat", [])
    all_feat = feature_num + feature_cat
    return _validation_stats_for_model_input(pairs_df, all_feat)


def _budget_validation_stats(pairs_df: pd.DataFrame, bundle: dict[str, Any]) -> dict[str, Any] | None:
    """Валидационная статистика для входа budget-модели (feature_cols)."""
    feature_cols = bundle.get("feature_cols", [])
    if not feature_cols:
        return None
    return _validation_stats_for_model_input(pairs_df, feature_cols)


def _input_validation_stats(payload: RecommendationsRequest) -> dict[str, Any]:
    """Краткая статистика по входящему запросу: пары, обязательные поля."""
    pairs = payload.pairs
    n = len(pairs)
    required_keys = ("party_rk", "hcb_month", "loyalty_cashback_category_nm")
    missing_per_key = {k: sum(1 for p in pairs if p.get(k) is None or (isinstance(p.get(k), float) and pd.isna(p.get(k)))) for k in required_keys}
    return {
        "pairs_count": n,
        "top_k": payload.top_k,
        "client_id": payload.client_id,
        "month": payload.month,
        "missing_in_pairs": missing_per_key,
    }


def _apply_budget_filter(ranked_df: pd.DataFrame) -> pd.DataFrame:
    if "budget_per_client" not in ranked_df.columns:
        return ranked_df

    constrained = ranked_df.copy()
    constrained["budget_per_client"] = pd.to_numeric(constrained["budget_per_client"], errors="coerce")
    has_budget_mask = constrained["budget_per_client"].notna()
    if not has_budget_mask.any():
        return constrained

    expected = np.full(len(constrained), np.nan, dtype=float)
    try:
        budget_bundle = get_budget_bundle()
    except FileNotFoundError as exc:
        logger.warning("Budget predictor bundle unavailable, skip budget filter: %s", exc)
        constrained["pred_expected_cashback"] = np.nan
        return constrained
    expected[has_budget_mask.to_numpy()] = _predict_expected_cashback(
        constrained.loc[has_budget_mask],
        budget_bundle,
    )
    constrained["pred_expected_cashback"] = expected

    within_budget_mask = (
        ~has_budget_mask
        | (
            constrained["pred_expected_cashback"].notna()
            & (constrained["pred_expected_cashback"] <= constrained["budget_per_client"])
        )
    )
    return constrained.loc[within_budget_mask].copy()


app = FastAPI(
    title="Cashback Recommendation Service",
    description="Returns ranked cashback categories using the exported model bundle.",
    version="1.0.0",
)


@app.get("/health")
def health() -> dict[str, str]:
    # Warm-up the model to fail fast if artifact is missing.
    get_reco_bundle()
    get_budget_bundle()
    get_reference_df()
    runtime_info = get_runtime_info()
    return {
        "status": "ok",
        "model_version": runtime_info["model_version"],
        "data_snapshot": runtime_info["data_snapshot"],
    }


@app.get("/debug/input-for-user")
def debug_input_for_user(
    client_id: int,
    month: str = "2026-03-01",
) -> dict[str, Any]:
    """
    Провалидировать, что подаётся на вход модели для данного пользователя.
    Возвращает: какой reference использован, какие фичи есть/отсутствуют, различаются ли значения по строкам.
    """
    ref_path = REFERENCE_MERGED_PATH if REFERENCE_MERGED_PATH.exists() else REFERENCE_DATA_PATH
    reference_df = get_reference_df()
    client_rows = reference_df[reference_df["party_rk"] == client_id]
    month_dt = pd.to_datetime(month, errors="coerce")
    if pd.isna(month_dt):
        target_rows = pd.DataFrame()
    else:
        target_rows = client_rows[client_rows["hcb_month"] == month_dt]
    if target_rows.empty and not client_rows.empty:
        latest = client_rows["hcb_month"].max()
        target_rows = client_rows[client_rows["hcb_month"] == latest]
    if target_rows.empty:
        return {
            "client_id": client_id,
            "month": month,
            "reference_path": str(ref_path),
            "client_rows_in_reference": int(len(client_rows)),
            "target_rows_for_month": 0,
            "message": "No rows in reference for this client (or month). Enrichment will not run.",
            "bundle_features_present": [],
            "bundle_features_missing": [],
        }
    # Строим пары как бэкенд: по одной на категорию из target_rows (или дефолтный набор)
    categories = target_rows["loyalty_cashback_category_nm"].dropna().unique().tolist()
    if not categories:
        categories = ["Супермаркеты", "Аптеки", "Фастфуд", "Такси", "Красота"]
    pairs_df = pd.DataFrame([
        {"party_rk": client_id, "hcb_month": month_dt, "loyalty_cashback_category_nm": cat, "cb_percent": 5.0, "budget_per_client": 1000.0}
        for cat in categories[:21]
    ])
    pairs_df = _build_client_enriched_pairs(pairs_df, client_id, month)
    pairs_df = _recompute_context_features(pairs_df)
    bundle = get_reco_bundle()
    feature_num = bundle["feature_num"]
    feature_cat = bundle["feature_cat"]
    all_feat = feature_num + feature_cat
    present = [c for c in all_feat if c in pairs_df.columns]
    missing = [c for c in all_feat if c not in pairs_df.columns]
    varies = {}
    for c in present:
        s = pairs_df[c]
        if c in feature_num:
            s = pd.to_numeric(s, errors="coerce").fillna(0.0)
        n = s.nunique()
        varies[c] = {"nunique": int(n), "varies": n > 1}
    sample_row = pairs_df.iloc[0]
    sample = {}
    for c in present:
        if c not in sample_row.index:
            continue
        v = sample_row[c]
        if pd.isna(v):
            continue
        try:
            sample[c] = float(v) if c in feature_num else str(v)
        except (TypeError, ValueError):
            sample[c] = str(v)
    return {
        "client_id": client_id,
        "month": month,
        "reference_path": str(ref_path),
        "client_rows_in_reference": int(len(client_rows)),
        "target_rows_for_month": int(len(target_rows)),
        "enriched_rows_count": len(pairs_df),
        "bundle_features_present": present,
        "bundle_features_missing": missing,
        "feature_varies_per_row": varies,
        "sample_row_keys": list(sample.keys())[:40],
        "sample_row_values": sample,
    }


@app.post("/v1/cashbacks/recommendations", response_model=RecommendationsResponse)
def get_recommendations(payload: RecommendationsRequest) -> RecommendationsResponse:
    try:
        # Логирование валидации входа запроса (количество пар, отсутствующие поля в парах)
        input_stats = _input_validation_stats(payload)
        logger.info(
            "recommendations request validation: pairs_count=%s top_k=%s client_id=%s month=%s missing_in_pairs=%s",
            input_stats["pairs_count"],
            input_stats["top_k"],
            input_stats["client_id"],
            input_stats["month"],
            input_stats["missing_in_pairs"],
        )

        bundle = get_reco_bundle()
        runtime_info = get_runtime_info()
        pairs_df = pd.DataFrame(payload.pairs)
        if pairs_df.empty:
            raise HTTPException(status_code=400, detail="pairs must not be empty")

        if "party_rk" in pairs_df.columns:
            pairs_df["party_rk"] = pd.to_numeric(pairs_df["party_rk"], errors="coerce")
        if "hcb_month" in pairs_df.columns:
            pairs_df["hcb_month"] = pd.to_datetime(pairs_df["hcb_month"], errors="coerce")
        if "loyalty_cashback_category_nm" in pairs_df.columns:
            pairs_df["loyalty_cashback_category_nm"] = pairs_df["loyalty_cashback_category_nm"].astype(str)
        if "cb_percent" in pairs_df.columns:
            pairs_df["cb_percent"] = pd.to_numeric(pairs_df["cb_percent"], errors="coerce").fillna(0.0)
        if "budget_per_client" in pairs_df.columns:
            pairs_df["budget_per_client"] = pd.to_numeric(pairs_df["budget_per_client"], errors="coerce")

        if payload.client_id is not None and payload.month is not None:
            pairs_df = _build_client_enriched_pairs(
                pairs_df=pairs_df,
                client_id=payload.client_id,
                month=payload.month,
            )

        pairs_df = _recompute_context_features(pairs_df)

        # Логирование валидации входа модели (present/missing фичи после обогащения)
        reco_stats = _reco_validation_stats(pairs_df, bundle)
        logger.info(
            "model input validation (reco): required=%s present=%s missing=%s missing_sample=%s",
            reco_stats["required_total"],
            reco_stats["present_count"],
            reco_stats["missing_count"],
            reco_stats["missing_list_sample"],
        )
        try:
            budget_bundle = get_budget_bundle()
            budget_stats = _budget_validation_stats(pairs_df, budget_bundle)
            if budget_stats:
                logger.info(
                    "model input validation (budget): required=%s present=%s missing=%s missing_sample=%s",
                    budget_stats["required_total"],
                    budget_stats["present_count"],
                    budget_stats["missing_count"],
                    budget_stats["missing_list_sample"],
                )
        except FileNotFoundError:
            pass

        scored = pairs_df.copy()
        scored["score"] = score_pairs(scored, bundle) * SCORE_SCALE
        contributions_list = get_feature_contributions(scored, bundle, top_n=30, sort_by_abs=True)
        contributions_by_idx = {scored.index[i]: contributions_list[i] for i in range(len(scored))}

        ranked_scored = scored.sort_values("score", ascending=False)

        # items и per_category_feature_importance: один порядок (все кешбеки после скоринга и сортировки).
        items: list[CategoryScore] = []
        per_category_feature_importance: list[CategoryFeatureImportance] = []
        for _, row in ranked_scored.iterrows():
            idx = row.name
            items.append(
                CategoryScore(
                    category=str(row["loyalty_cashback_category_nm"]),
                    score=float(row["score"]),
                )
            )
            contrib = contributions_by_idx.get(idx, {"category": "", "feature_contributions": []})
            per_category_feature_importance.append(
                CategoryFeatureImportance(
                    category=contrib["category"],
                    feature_contributions=[
                        FeatureContribution(feature=fc["feature"], contribution=fc["contribution"])
                        for fc in contrib["feature_contributions"]
                    ],
                )
            )

        ranked_scored = _apply_budget_filter(ranked_scored)
        if "pred_expected_cashback" not in ranked_scored.columns:
            ranked_scored["pred_expected_cashback"] = np.nan
        ranked_scored = ranked_scored.head(payload.top_k)[
            ["loyalty_cashback_category_nm", "score", "pred_expected_cashback"]
        ]
        predictions = [
            CashbackPrediction(
                category=str(row["loyalty_cashback_category_nm"]),
                score=float(row["score"]),
                pred_expected_cashback=(
                    None
                    if pd.isna(row.get("pred_expected_cashback"))
                    else float(row["pred_expected_cashback"])
                ),
            )
            for _, row in ranked_scored.iterrows()
        ]
        logger.info(
            "recommendations success: model_version=%s data_snapshot=%s out_count=%s",
            runtime_info["model_version"],
            runtime_info["data_snapshot"],
            len(predictions),
        )
        return RecommendationsResponse(
            cashbacks=[item.category for item in predictions],
            predictions=predictions,
            model_version=runtime_info["model_version"],
            data_snapshot=runtime_info["data_snapshot"],
            items=items,
            per_category_feature_importance=per_category_feature_importance,
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Recommendations failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Prediction failed: {exc}") from exc


@app.post("/v1/cashbacks/list", response_model=list[str])
def get_cashbacks_list(payload: RecommendationsRequest) -> list[str]:
    return get_recommendations(payload).cashbacks
