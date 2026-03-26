from __future__ import annotations

import argparse
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
from scipy.special import expit
from scipy.sparse import issparse


DEFAULT_BUNDLE_PATH = Path("artifacts") / "cashback_reco_bundle.joblib"


def load_bundle(bundle_path: Path = DEFAULT_BUNDLE_PATH) -> Dict:
    if not bundle_path.exists():
        raise FileNotFoundError(
            f"Bundle not found: {bundle_path}. "
            f"Run export cell in cashback_models.ipynb first."
        )
    return joblib.load(bundle_path)


def _model_proba(model, x_enc) -> np.ndarray:
    if hasattr(model, "predict_proba"):
        return model.predict_proba(x_enc)[:, 1]
    if hasattr(model, "decision_function"):
        return expit(model.decision_function(x_enc))
    raise TypeError(f"Model {type(model).__name__} has no probability interface.")


def _predict_base_proba(name: str, model, x_enc) -> np.ndarray:
    x_input = x_enc
    if name == "catboost" and hasattr(x_enc, "toarray"):
        x_input = x_enc.toarray()
    return _model_proba(model, x_input)


def _build_meta_matrix(models: Dict, feature_order: list[str], x_enc) -> np.ndarray:
    if len(feature_order) != len(set(feature_order)):
        raise ValueError("meta_feature_order contains duplicates.")

    cols: list[np.ndarray] = []
    for name in feature_order:
        if name not in models:
            raise KeyError(f"Model '{name}' not found in bundle['models'].")
        cols.append(_predict_base_proba(name, models[name], x_enc))
    return np.column_stack(cols)


def score_pairs(pairs_df: pd.DataFrame, bundle: Dict) -> np.ndarray:
    feature_num = bundle["feature_num"]
    feature_cat = bundle["feature_cat"]
    preprocessor = bundle["preprocessor"]
    models = bundle["models"]

    x = pairs_df.copy()
    for c in feature_num:
        if c not in x.columns:
            x[c] = 0.0
        x[c] = pd.to_numeric(x[c], errors="coerce").fillna(0.0)

    for c in feature_cat:
        if c not in x.columns:
            x[c] = "__MISSING__"
        x[c] = x[c].astype("string").fillna("__MISSING__")

    x_enc = preprocessor.transform(x[feature_num + feature_cat])
    meta_model = bundle.get("meta_model")
    meta_feature_order = bundle.get("meta_feature_order")

    # New format: stacking meta-model on top of base model probabilities.
    if meta_model is not None and meta_feature_order:
        x_meta = _build_meta_matrix(models, list(meta_feature_order), x_enc)
        expected_cols = getattr(meta_model, "n_features_in_", len(meta_feature_order))
        if x_meta.shape[1] != expected_cols:
            raise ValueError(
                f"Meta feature width mismatch: expected {expected_cols}, got {x_meta.shape[1]}"
            )
        return _model_proba(meta_model, x_meta)

    # Legacy fallback: weighted blending of base models.
    model_weights = bundle.get("model_weights")
    if model_weights is None:
        model_weights = {name: 1.0 for name in models.keys()}

    proba = np.zeros(x_enc.shape[0], dtype=float)
    used = 0
    for name, model in models.items():
        weight = float(model_weights.get(name, 0.0))
        if weight <= 0:
            continue
        proba += weight * _predict_base_proba(name, model, x_enc)
        used += 1

    if used == 0:
        raise ValueError("No active models found for scoring.")
    return proba


def _get_encoded_matrix(pairs_df: pd.DataFrame, bundle: Dict) -> np.ndarray:
    """Prepare feature matrix and transform with preprocessor (same logic as score_pairs)."""
    feature_num = bundle["feature_num"]
    feature_cat = bundle["feature_cat"]
    preprocessor = bundle["preprocessor"]

    x = pairs_df.copy()
    for c in feature_num:
        if c not in x.columns:
            x[c] = 0.0
        x[c] = pd.to_numeric(x[c], errors="coerce").fillna(0.0)

    for c in feature_cat:
        if c not in x.columns:
            x[c] = "__MISSING__"
        x[c] = x[c].astype("string").fillna("__MISSING__")

    x_enc = preprocessor.transform(x[feature_num + feature_cat])
    if issparse(x_enc):
        x_enc = x_enc.toarray()
    return np.asarray(x_enc, dtype=np.float64)


def get_feature_contributions(
    pairs_df: pd.DataFrame,
    bundle: Dict,
    top_n: Optional[int] = None,
    sort_by_abs: bool = True,
) -> List[Dict[str, Any]]:
    """
    For each row (client–category pair), compute feature contributions to the score
    using linear base models: contribution_j = coef_[j] * x_enc[j].
    Averages contributions over all base models that have coef_ (e.g. logreg, ridge).

    Returns a list of dicts in the same order as pairs_df, each:
      {"category": str, "feature_contributions": [{"feature": str, "contribution": float}, ...]}
    """
    x_enc = _get_encoded_matrix(pairs_df, bundle)
    preprocessor = bundle["preprocessor"]
    models = bundle["models"]

    feature_names = preprocessor.get_feature_names_out()
    if isinstance(feature_names, np.ndarray):
        feature_names = feature_names.tolist()
    n_features = len(feature_names)

    if x_enc.shape[1] != n_features:
        raise ValueError(
            f"Encoded width {x_enc.shape[1]} does not match feature names count {n_features}"
        )

    # Collect coef_ from base models that support it (logreg, ridge)
    coefs_list: List[np.ndarray] = []
    for name, model in models.items():
        if not hasattr(model, "coef_"):
            continue
        coef = np.asarray(model.coef_, dtype=np.float64).ravel()
        if coef.shape[0] != n_features:
            continue
        coefs_list.append(coef)

    if not coefs_list:
        # No linear base model: return zeros for all features so API still returns structure
        coef_avg = np.zeros(n_features, dtype=np.float64)
    else:
        coef_avg = np.mean(coefs_list, axis=0)

    n_rows = x_enc.shape[0]
    category_col = "loyalty_cashback_category_nm"
    categories = (
        pairs_df[category_col].astype(str).tolist()
        if category_col in pairs_df.columns
        else [""] * n_rows
    )

    result: List[Dict[str, Any]] = []
    for i in range(n_rows):
        contrib = coef_avg * x_enc[i]
        pairs_list = [(feature_names[j], float(contrib[j])) for j in range(n_features)]
        if sort_by_abs:
            pairs_list.sort(key=lambda p: abs(p[1]), reverse=True)
        else:
            pairs_list.sort(key=lambda p: p[1], reverse=True)
        if top_n is not None and top_n > 0:
            pairs_list = pairs_list[:top_n]
        result.append(
            {
                "category": categories[i],
                "feature_contributions": [
                    {"feature": name, "contribution": val} for name, val in pairs_list
                ],
            }
        )
    return result


def rank_categories_for_client_month(
    pairs_df: pd.DataFrame,
    bundle: Dict,
    client_id: int,
    month: str,
    top_k: int = 10,
) -> pd.DataFrame:
    month_dt = pd.to_datetime(month)
    subset = pairs_df[
        (pairs_df["party_rk"] == client_id) & (pd.to_datetime(pairs_df["hcb_month"]) == month_dt)
    ].copy()
    if subset.empty:
        return subset

    subset["score"] = score_pairs(subset, bundle)
    cols = ["party_rk", "hcb_month", "loyalty_cashback_category_nm", "score"]
    return subset.sort_values("score", ascending=False)[cols].head(top_k)


def best_supermarket_percent(
    base_row: pd.DataFrame,
    bundle: Dict,
    pct_range: Iterable[int] = range(1, 18),
) -> Tuple[Optional[int], Optional[float]]:
    if "cb_percent" not in bundle["feature_num"]:
        return None, None

    row = base_row.iloc[[0]].copy()
    row["loyalty_cashback_category_nm"] = "Супермаркеты"

    best_pct: Optional[int] = None
    best_score = -1.0
    for pct in pct_range:
        row["cb_percent"] = float(pct)
        score = float(score_pairs(row, bundle)[0])
        if score > best_score:
            best_pct = int(pct)
            best_score = score
    return best_pct, best_score


def main() -> None:
    parser = argparse.ArgumentParser(description="Use exported cashback recommender model.")
    parser.add_argument(
        "--bundle",
        type=Path,
        default=DEFAULT_BUNDLE_PATH,
        help="Path to exported joblib bundle",
    )
    parser.add_argument(
        "--input",
        type=Path,
        required=True,
        help="CSV file with candidate offers (must include party_rk, hcb_month, loyalty_cashback_category_nm)",
    )
    parser.add_argument("--client-id", type=int, help="Client id for ranking demo")
    parser.add_argument("--month", type=str, help="Month for ranking demo, e.g. 2027-07-01")
    parser.add_argument("--top-k", type=int, default=10, help="Top K categories")
    args = parser.parse_args()

    bundle = load_bundle(args.bundle)
    df = pd.read_csv(args.input)
    if "hcb_month" in df.columns:
        df["hcb_month"] = pd.to_datetime(df["hcb_month"])

    if args.client_id is not None and args.month is not None:
        ranked = rank_categories_for_client_month(df, bundle, args.client_id, args.month, top_k=args.top_k)
        if ranked.empty:
            print("No rows for the specified client/month.")
            return
        print(ranked.to_string(index=False))

        base = ranked.iloc[[0]].copy()
        merged_base = df[
            (df["party_rk"] == args.client_id) & (pd.to_datetime(df["hcb_month"]) == pd.to_datetime(args.month))
        ].head(1)
        if not merged_base.empty:
            pct, score = best_supermarket_percent(merged_base, bundle)
            print(f"\nBest cb_percent for Супермаркеты: {pct}, score={score:.6f}")
        return

    df["score"] = score_pairs(df, bundle)
    print(df[["party_rk", "hcb_month", "loyalty_cashback_category_nm", "score"]].head(args.top_k).to_string(index=False))


if __name__ == "__main__":
    main()
