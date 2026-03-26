"""
Сборка reference в один проход: cb.csv + dano.xlsx -> merge -> 15 агрегатных признаков -> data/reference_merged.csv.

Сервис подхватывает reference_merged.csv при наличии, иначе cb.csv.

Запуск через venv (из корня ModelsTrain):
  .venv\\Scripts\\python scripts/build_reference_merged.py
  или: run_build_merged.bat / run_build_merged.ps1
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"


def _rolling_mean(arr: np.ndarray, window: int) -> np.ndarray:
    """Rolling mean with min_periods=1, float32 out."""
    if len(arr) == 0:
        return np.empty(0, dtype=np.float32)
    idx = np.arange(len(arr), dtype=np.int32)
    left = np.maximum(0, idx - window + 1)
    csum = np.cumsum(arr.astype(np.float64))
    csum_pad = np.concatenate(([0.0], csum))
    sums = csum_pad[idx + 1] - csum_pad[left]
    denom = (idx - left + 1).astype(np.float64)
    return (sums / denom).astype(np.float32)


def _group_boundaries(df: pd.DataFrame, group_cols: list[str]) -> tuple[np.ndarray, np.ndarray]:
    """Start/end offsets for consecutive groups in pre-sorted df."""
    n = len(df)
    if n == 0:
        return np.empty(0, dtype=np.int32), np.empty(0, dtype=np.int32)
    is_start = np.zeros(n, dtype=bool)
    is_start[0] = True
    for col in group_cols:
        arr = df[col].to_numpy()
        is_start[1:] |= arr[1:] != arr[:-1]
    starts = np.flatnonzero(is_start).astype(np.int32)
    ends = np.concatenate((starts[1:], np.array([n], dtype=np.int32)))
    return starts, ends
CB_PATH = DATA_DIR / "cb.csv"
DANO_PATH = DATA_DIR / "dano.xlsx"
OUT_PATH = DATA_DIR / "reference_merged.csv"
OUT_PATH_NEW = DATA_DIR / "reference_merged_new.csv"
CHUNK_MERGE = 400_000
CHUNK_READ = 200_000

KEY_COLS = [
    "party_rk",
    "hcb_month",
    "loyalty_cashback_category_nm",
    "active_flg",
    "cashback",
    "gmv",
    "offer_score",
]
ENGINEERED_COLS = [
    "client_cat_prev_cnt",
    "client_cat_prev_active_sum",
    "client_cat_prev_active_rate",
    "client_cat_roll3_active_rate",
    "client_cat_roll6_active_rate",
    "client_prev_cnt",
    "client_prev_active_sum",
    "client_prev_active_rate",
    "client_roll3_active_rate",
    "client_cat_months_since_last_active",
    "cat_prev_chosen_sum",
    "cat_prev_rows",
    "cat_prev_choice_rate",
    "cat_roll3_choice_rate",
    "cat_roll6_choice_rate",
]


def build_chosen_flg(base: pd.DataFrame) -> pd.Series:
    """Один выбранный оффер на (party_rk, hcb_month) среди active_flg=1: max cashback, gmv, offer_score."""
    key_cols = ["party_rk", "hcb_month"]
    full_index = base.index
    work = base.dropna(subset=["active_flg"]).copy()
    work["active_flg"] = pd.to_numeric(work["active_flg"], errors="coerce").fillna(0)
    active = work[work["active_flg"] == 1].copy()
    if active.empty:
        return pd.Series(0.0, index=full_index)
    for c in ["cashback", "gmv", "offer_score"]:
        if c in active.columns:
            active[c] = pd.to_numeric(active[c], errors="coerce").fillna(0.0)
        else:
            active[c] = 0.0
    active["__row_id"] = active.index.astype(np.int64)
    sort_cols = key_cols + ["cashback", "gmv", "offer_score", "__row_id"]
    ascending = [True, True, False, False, False, True]
    primary = (
        active.sort_values(sort_cols, ascending=ascending)
        .drop_duplicates(subset=key_cols, keep="first")
    )
    chosen_idx = primary["__row_id"].to_numpy(dtype=np.int64)
    chosen = pd.Series(0.0, index=full_index)
    chosen.loc[chosen_idx] = 1.0
    return chosen.fillna(0.0)


def build_cc_month(df: pd.DataFrame, target: str) -> pd.DataFrame:
    """(party_rk, loyalty_cashback_category_nm, hcb_month) + client_cat_* фичи."""
    df = df.sort_values(["party_rk", "loyalty_cashback_category_nm", "hcb_month"]).reset_index(drop=True)
    cc = (
        df.groupby(["party_rk", "loyalty_cashback_category_nm", "hcb_month"], as_index=False)
        .agg(cc_rows_month=(target, "size"), cc_active_sum_month=(target, "sum"))
        .sort_values(["party_rk", "loyalty_cashback_category_nm", "hcb_month"])
        .reset_index(drop=True)
    )
    cc["cc_active_rate_month"] = cc["cc_active_sum_month"] / cc["cc_rows_month"].replace(0, np.nan).fillna(0)
    grp = cc.groupby(["party_rk", "loyalty_cashback_category_nm"], sort=False)
    cc["client_cat_prev_cnt"] = grp.cumcount().astype(np.int32)
    prev_sum = grp["cc_active_sum_month"].cumsum() - cc["cc_active_sum_month"]
    prev_rows = grp["cc_rows_month"].cumsum() - cc["cc_rows_month"]
    cc["client_cat_prev_active_sum"] = prev_sum.astype(np.float32)
    cc["client_cat_prev_active_rate"] = np.where(prev_rows > 0, prev_sum / prev_rows, 0.0).astype(np.float32)
    a_rate_prev = grp["cc_active_rate_month"].shift(1).fillna(0.0).astype(np.float32)
    roll3 = np.zeros(len(cc), dtype=np.float32)
    roll6 = np.zeros(len(cc), dtype=np.float32)
    starts, ends = _group_boundaries(cc, ["party_rk", "loyalty_cashback_category_nm"])
    rate_values = a_rate_prev.to_numpy()
    for s, e in zip(starts, ends):
        seg = rate_values[s:e]
        roll3[s:e] = _rolling_mean(seg, 3)
        roll6[s:e] = _rolling_mean(seg, 6)
    cc["client_cat_roll3_active_rate"] = roll3
    cc["client_cat_roll6_active_rate"] = roll6
    cc["month_has_active"] = (cc["cc_active_sum_month"] > 0).astype(np.int8)
    cc["active_month_mark"] = cc["hcb_month"].where(cc["month_has_active"] == 1)
    cc["last_active_month_prev"] = (
        cc.groupby(["party_rk", "loyalty_cashback_category_nm"], sort=False)["active_month_mark"]
        .ffill()
        .groupby([cc["party_rk"], cc["loyalty_cashback_category_nm"]], sort=False)
        .shift(1)
    )
    months_delta = (
        (cc["hcb_month"].dt.year - cc["last_active_month_prev"].dt.year) * 12
        + (cc["hcb_month"].dt.month - cc["last_active_month_prev"].dt.month)
    )
    cc["client_cat_months_since_last_active"] = months_delta.fillna(99).astype(np.float32)
    return cc[
        [
            "party_rk",
            "loyalty_cashback_category_nm",
            "hcb_month",
            "client_cat_prev_cnt",
            "client_cat_prev_active_sum",
            "client_cat_prev_active_rate",
            "client_cat_roll3_active_rate",
            "client_cat_roll6_active_rate",
            "client_cat_months_since_last_active",
        ]
    ]


def build_c_month(df: pd.DataFrame, target: str) -> pd.DataFrame:
    """(party_rk, hcb_month) + client_prev_*, client_roll3_active_rate."""
    df = df.sort_values(["party_rk", "hcb_month"]).reset_index(drop=True)
    c = (
        df.groupby(["party_rk", "hcb_month"], as_index=False)
        .agg(c_rows_month=(target, "size"), c_active_sum_month=(target, "sum"))
        .sort_values(["party_rk", "hcb_month"])
        .reset_index(drop=True)
    )
    c["c_active_rate_month"] = c["c_active_sum_month"] / c["c_rows_month"].replace(0, np.nan).fillna(0)
    grp = c.groupby("party_rk", sort=False)
    c["client_prev_cnt"] = grp.cumcount().astype(np.int32)
    c_prev_sum = grp["c_active_sum_month"].cumsum() - c["c_active_sum_month"]
    c_prev_rows = grp["c_rows_month"].cumsum() - c["c_rows_month"]
    c["client_prev_active_sum"] = c_prev_sum.astype(np.float32)
    c["client_prev_active_rate"] = np.where(c_prev_rows > 0, c_prev_sum / c_prev_rows, 0.0).astype(np.float32)
    c_rate_prev = grp["c_active_rate_month"].shift(1).fillna(0.0).astype(np.float32)
    roll3 = np.zeros(len(c), dtype=np.float32)
    starts, ends = _group_boundaries(c, ["party_rk"])
    rate_values = c_rate_prev.to_numpy()
    for s, e in zip(starts, ends):
        roll3[s:e] = _rolling_mean(rate_values[s:e], 3)
    c["client_roll3_active_rate"] = roll3
    return c[
        [
            "party_rk",
            "hcb_month",
            "client_prev_cnt",
            "client_prev_active_sum",
            "client_prev_active_rate",
            "client_roll3_active_rate",
        ]
    ]


def build_cat_month(df: pd.DataFrame, target: str) -> pd.DataFrame:
    """(loyalty_cashback_category_nm, hcb_month) + cat_prev_*, cat_roll3/6_choice_rate."""
    df = df.sort_values(["loyalty_cashback_category_nm", "hcb_month"]).reset_index(drop=True)
    cat = (
        df.groupby(["loyalty_cashback_category_nm", "hcb_month"], as_index=False)
        .agg(cat_rows_month=(target, "size"), cat_chosen_sum_month=(target, "sum"))
        .sort_values(["loyalty_cashback_category_nm", "hcb_month"])
        .reset_index(drop=True)
    )
    cat["cat_choice_rate_month"] = cat["cat_chosen_sum_month"] / cat["cat_rows_month"].replace(0, np.nan).fillna(0)
    grp = cat.groupby("loyalty_cashback_category_nm", sort=False)
    cat_prev_sum = grp["cat_chosen_sum_month"].cumsum() - cat["cat_chosen_sum_month"]
    cat_prev_rows = grp["cat_rows_month"].cumsum() - cat["cat_rows_month"]
    cat["cat_prev_chosen_sum"] = cat_prev_sum.astype(np.float32)
    cat["cat_prev_rows"] = cat_prev_rows.astype(np.float32)
    cat["cat_prev_choice_rate"] = np.where(cat_prev_rows > 0, cat_prev_sum / cat_prev_rows, 0.0).astype(np.float32)
    cat_rate_prev = grp["cat_choice_rate_month"].shift(1).fillna(0.0).astype(np.float32)
    roll3 = np.zeros(len(cat), dtype=np.float32)
    roll6 = np.zeros(len(cat), dtype=np.float32)
    starts, ends = _group_boundaries(cat, ["loyalty_cashback_category_nm"])
    rate_values = cat_rate_prev.to_numpy()
    for s, e in zip(starts, ends):
        seg = rate_values[s:e]
        roll3[s:e] = _rolling_mean(seg, 3)
        roll6[s:e] = _rolling_mean(seg, 6)
    cat["cat_roll3_choice_rate"] = roll3
    cat["cat_roll6_choice_rate"] = roll6
    return cat[
        [
            "loyalty_cashback_category_nm",
            "hcb_month",
            "cat_prev_chosen_sum",
            "cat_prev_rows",
            "cat_prev_choice_rate",
            "cat_roll3_choice_rate",
            "cat_roll6_choice_rate",
        ]
    ]


def run_merge(dano: pd.DataFrame) -> None:
    """cb + dano -> OUT_PATH (chunked)."""
    cb_cols = pd.read_csv(CB_PATH, nrows=0).columns.tolist()
    overlap = [
        c
        for c in cb_cols
        if c not in ("party_rk", "hcb_month") and c in dano.columns
    ]
    print(f"  overlap columns (coalesce cb then dano): {len(overlap)}")
    first = True
    total_rows = 0
    for chunk in pd.read_csv(CB_PATH, chunksize=CHUNK_MERGE):
        chunk["hcb_month"] = pd.to_datetime(chunk["hcb_month"], errors="coerce")
        chunk["party_rk"] = pd.to_numeric(chunk["party_rk"], errors="coerce")
        merged = chunk.merge(
            dano,
            on=["party_rk", "hcb_month"],
            how="left",
            suffixes=("_cb", "_dano"),
        )
        for col in overlap:
            col_cb, col_dano = col + "_cb", col + "_dano"
            if col_cb in merged.columns and col_dano in merged.columns:
                merged[col] = merged[col_cb].fillna(merged[col_dano])
                merged = merged.drop(columns=[col_cb, col_dano])
        merged.to_csv(
            OUT_PATH,
            mode="w" if first else "a",
            header=first,
            index=False,
            date_format="%Y-%m-%d",
        )
        total_rows += len(merged)
        first = False
        print(f"  wrote chunk, total rows {total_rows}")
    print(f"  Merge done: {OUT_PATH} ({total_rows} rows)")


def run_engineered() -> None:
    """Читает OUT_PATH, добавляет 15 признаков, перезаписывает OUT_PATH."""
    header = pd.read_csv(OUT_PATH, nrows=0).columns.tolist()
    usecols_agg = [c for c in KEY_COLS if c in header]
    if "active_flg" not in usecols_agg:
        print("  active_flg not in merged; skipping engineered features.", file=sys.stderr)
        return
    for c in ["cashback", "gmv", "offer_score"]:
        if c not in usecols_agg and c in header:
            usecols_agg.append(c)
    if "offer_score" not in usecols_agg:
        usecols_agg.append("offer_score")

    print("  Loading minimal columns for aggregation (chunked)...")
    chunks = []
    for ch in pd.read_csv(OUT_PATH, usecols=usecols_agg, chunksize=CHUNK_READ, low_memory=False):
        ch["hcb_month"] = pd.to_datetime(ch["hcb_month"], errors="coerce")
        ch["party_rk"] = pd.to_numeric(ch["party_rk"], errors="coerce")
        ch = ch.dropna(subset=["party_rk", "hcb_month", "loyalty_cashback_category_nm"])
        chunks.append(ch)
    base = pd.concat(chunks, ignore_index=True)
    del chunks
    print(f"  Rows: {len(base)}")

    print("  Building chosen_flg...")
    base["chosen_flg"] = build_chosen_flg(base)
    target = "chosen_flg"

    print("  Building cc_month, c_month, cat_month...")
    cc_month = build_cc_month(base, target)
    c_month = build_c_month(base, target)
    cat_month = build_cat_month(base, target)
    del base

    print("  Writing reference_merged with engineered columns (chunked)...")
    first = True
    total = 0
    for chunk in pd.read_csv(OUT_PATH, chunksize=CHUNK_READ, low_memory=False):
        chunk["hcb_month"] = pd.to_datetime(chunk["hcb_month"], errors="coerce")
        chunk["party_rk"] = pd.to_numeric(chunk["party_rk"], errors="coerce")
        chunk = chunk.merge(
            cc_month,
            on=["party_rk", "loyalty_cashback_category_nm", "hcb_month"],
            how="left",
        )
        chunk = chunk.merge(c_month, on=["party_rk", "hcb_month"], how="left")
        chunk = chunk.merge(
            cat_month,
            on=["loyalty_cashback_category_nm", "hcb_month"],
            how="left",
        )
        for c in ENGINEERED_COLS:
            if c in chunk.columns:
                chunk[c] = pd.to_numeric(chunk[c], errors="coerce").fillna(0.0).astype(np.float32)
        chunk.to_csv(
            OUT_PATH_NEW,
            mode="w" if first else "a",
            header=first,
            index=False,
            date_format="%Y-%m-%d",
        )
        total += len(chunk)
        first = False
        print(f"  wrote chunk, total {total}")

    OUT_PATH_NEW.replace(OUT_PATH)
    print(f"  Engineered done: {len(ENGINEERED_COLS)} columns added.")


def main() -> None:
    if not CB_PATH.exists():
        print(f"Missing {CB_PATH}", file=sys.stderr)
        sys.exit(1)
    if not DANO_PATH.exists():
        print(f"Missing {DANO_PATH}", file=sys.stderr)
        sys.exit(1)

    print("[1/2] Merge: cb + dano -> reference_merged.csv")
    print("Loading dano...")
    dano = pd.read_excel(DANO_PATH, sheet_name=0)
    dano["hcb_month"] = pd.to_datetime(dano["hcb_month"], errors="coerce")
    dano = dano.rename(columns={"client_id": "party_rk"})
    if "client_id.1" in dano.columns:
        dano = dano.drop(columns=["client_id.1"])
    dano["party_rk"] = pd.to_numeric(dano["party_rk"], errors="coerce")
    print(f"  dano: {dano.shape}")

    run_merge(dano)
    del dano

    print("[2/2] Aggregation: add 15 engineered features")
    run_engineered()

    print(f"Done: {OUT_PATH}")


if __name__ == "__main__":
    main()
