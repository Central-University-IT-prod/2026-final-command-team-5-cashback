from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = ROOT.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from use import load_bundle, score_pairs

DATA_DIR = ROOT / "data"
REFERENCE_MERGED_PATH = DATA_DIR / "reference_merged.csv"
REFERENCE_CB_PATH = DATA_DIR / "cb.csv"
DEFAULT_OUTPUT_PATH = REPO_ROOT / "backend" / "src" / "main" / "resources" / "ml" / "category_mean_scores.csv"

MANDATORY_COLS = ["party_rk", "hcb_month", "loyalty_cashback_category_nm", "offer_score", "cb_percent"]
CM_BASE_COLS = ("offer_score", "cb_percent")


def recompute_context_features(pairs_df: pd.DataFrame) -> pd.DataFrame:
    if pairs_df.empty:
        return pairs_df
    out = pairs_df.copy()
    for col in CM_BASE_COLS:
        if col not in out.columns:
            out[col] = 0.0
        out[col] = pd.to_numeric(out[col], errors="coerce").fillna(0.0)
    grp = out.groupby(["party_rk", "hcb_month"], sort=False)
    for col in CM_BASE_COLS:
        base = out[col].astype(np.float64)
        cm_max = grp[col].transform("max")
        cm_mean = grp[col].transform("mean")
        cm_std = grp[col].transform("std").fillna(0.0)
        out[f"{col}_cm_rank_pct"] = grp[col].rank(method="average", pct=True).astype(np.float32)
        out[f"{col}_cm_gap_to_max"] = (cm_max - base).astype(np.float32)
        out[f"{col}_cm_zscore"] = np.where(cm_std > 1e-8, (base - cm_mean) / cm_std, 0.0).astype(np.float32)
    return out


def build_pairs_for_user(target_rows: pd.DataFrame, client_id: int, month_dt: pd.Timestamp, categories: list[str]) -> list[dict[str, Any]]:
    template = target_rows.iloc[0]
    rows: list[dict[str, Any]] = []
    for category in categories:
        matched = target_rows[target_rows["loyalty_cashback_category_nm"] == category]
        source = matched.iloc[0] if not matched.empty else template
        row = source.to_dict()
        row["party_rk"] = client_id
        row["hcb_month"] = month_dt
        row["loyalty_cashback_category_nm"] = category
        rows.append(row)
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Compute mean recommendation score by category across users."
    )
    parser.add_argument(
        "--month",
        type=str,
        default=None,
        help="Target month YYYY-MM-DD. If omitted, latest month per user is used.",
    )
    parser.add_argument(
        "--users-limit",
        type=int,
        default=None,
        help="Optional limit of users for quick run.",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=1000,
        help="Users per scoring batch.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT_PATH,
        help="Output CSV path (cat_id,mean_score). Defaults to backend resources/ml/category_mean_scores.csv.",
    )
    args = parser.parse_args()

    bundle = load_bundle(ROOT / "artifacts" / "cashback_reco_bundle.joblib")
    feature_cols = list(dict.fromkeys(bundle["feature_num"] + bundle["feature_cat"] + MANDATORY_COLS))

    ref_path = REFERENCE_MERGED_PATH if REFERENCE_MERGED_PATH.exists() else REFERENCE_CB_PATH
    if not ref_path.exists():
        raise FileNotFoundError(f"Reference not found: {ref_path}")

    header = pd.read_csv(ref_path, nrows=0).columns.tolist()
    usecols = [c for c in feature_cols if c in header]
    for c in ["party_rk", "hcb_month", "loyalty_cashback_category_nm"]:
        if c not in usecols and c in header:
            usecols.append(c)

    df = pd.read_csv(ref_path, usecols=usecols, low_memory=False)
    df["party_rk"] = pd.to_numeric(df["party_rk"], errors="coerce")
    df["hcb_month"] = pd.to_datetime(df["hcb_month"], errors="coerce")
    df["loyalty_cashback_category_nm"] = df["loyalty_cashback_category_nm"].astype("string")
    df = df.dropna(subset=["party_rk", "hcb_month", "loyalty_cashback_category_nm"]).copy()
    df["party_rk"] = df["party_rk"].astype(np.int64)

    categories = sorted(df["loyalty_cashback_category_nm"].dropna().unique().tolist())
    if not categories:
        raise ValueError("No categories found in reference.")

    user_ids = df["party_rk"].drop_duplicates().tolist()
    if args.users_limit is not None and args.users_limit > 0:
        user_ids = user_ids[: args.users_limit]
    user_set = set(user_ids)

    month_dt = pd.to_datetime(args.month, errors="coerce") if args.month else None

    users_data: dict[int, pd.DataFrame] = {}
    # groupby once, then pick target month per user
    for client_id, g in df.groupby("party_rk", sort=False):
        if client_id not in user_set:
            continue
        if month_dt is not None:
            target = g[g["hcb_month"] == month_dt]
            if target.empty:
                latest = g["hcb_month"].max()
                target = g[g["hcb_month"] == latest]
        else:
            latest = g["hcb_month"].max()
            target = g[g["hcb_month"] == latest]
        if not target.empty:
            users_data[int(client_id)] = target

    if not users_data:
        raise ValueError("No users with target rows found.")

    score_sum: dict[str, float] = {cat: 0.0 for cat in categories}
    score_cnt: dict[str, int] = {cat: 0 for cat in categories}

    valid_users = list(users_data.keys())
    total_users = len(valid_users)
    batch_size = max(1, int(args.batch_size))

    for i in range(0, total_users, batch_size):
        batch_users = valid_users[i : i + batch_size]
        batch_rows: list[dict[str, Any]] = []
        for client_id in batch_users:
            target = users_data[client_id]
            effective_month = target["hcb_month"].iloc[0]
            batch_rows.extend(
                build_pairs_for_user(
                    target_rows=target,
                    client_id=client_id,
                    month_dt=effective_month,
                    categories=categories,
                )
            )

        pairs_df = pd.DataFrame(batch_rows)
        pairs_df = recompute_context_features(pairs_df)
        scores = score_pairs(pairs_df, bundle)
        pairs_df["score"] = scores

        agg = pairs_df.groupby("loyalty_cashback_category_nm", as_index=False)["score"].agg(["sum", "count"]).reset_index()
        agg = agg.rename(columns={"loyalty_cashback_category_nm": "cat_id"})
        for _, row in agg.iterrows():
            cat = str(row["cat_id"])
            score_sum[cat] += float(row["sum"])
            score_cnt[cat] += int(row["count"])

        done = min(i + batch_size, total_users)
        print(f"Processed users: {done}/{total_users}")

    out_rows = []
    for cat in categories:
        cnt = score_cnt.get(cat, 0)
        mean_score = (score_sum.get(cat, 0.0) / cnt) if cnt > 0 else 0.0
        out_rows.append({"cat_id": cat, "mean_score": mean_score})

    out_df = pd.DataFrame(out_rows).sort_values("mean_score", ascending=False).reset_index(drop=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    out_df.to_csv(args.output, index=False)
    print(f"Saved: {args.output}")
    print(out_df.to_string(index=False))


if __name__ == "__main__":
    main()

