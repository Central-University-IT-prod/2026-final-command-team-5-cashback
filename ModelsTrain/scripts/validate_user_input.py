"""
Провалидировать, что подаётся на вход модели для указанного пользователя.
Запуск: из ModelsTrain с venv:
  .venv\\Scripts\\python scripts/validate_user_input.py 162041
  .venv\\Scripts\\python scripts/validate_user_input.py 162041 2027-07-01
"""
from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
REF_MERGED = DATA / "reference_merged.csv"
REF_CB = DATA / "cb.csv"
ARTIFACTS = ROOT / "artifacts"
BUNDLE_PATH = ARTIFACTS / "cashback_reco_bundle.joblib"


def main() -> None:
    client_id = int(sys.argv[1]) if len(sys.argv) > 1 else 162041
    month = sys.argv[2] if len(sys.argv) > 2 else "2026-03-01"
    ref_path = REF_MERGED if REF_MERGED.exists() else REF_CB
    if not ref_path.exists():
        print("Reference not found. Run build_reference_merged.py first.")
        sys.exit(1)
    print(f"Reference: {ref_path.name}")
    # Читаем чанками по 15k строк, оставляем только строки этого пользователя (все колонки нужны для present/missing)
    chunks = []
    for ch in pd.read_csv(ref_path, chunksize=15_000, low_memory=False):
        ch["party_rk"] = pd.to_numeric(ch["party_rk"], errors="coerce")
        part = ch[ch["party_rk"] == client_id]
        if not part.empty:
            chunks.append(part)
    if not chunks:
        client_rows = pd.DataFrame()
    else:
        client_rows = pd.concat(chunks, ignore_index=True)
        client_rows["hcb_month"] = pd.to_datetime(client_rows["hcb_month"], errors="coerce")
    print(f"  Rows for party_rk={client_id}: {len(client_rows)}")
    if client_rows.empty:
        print("  No data for this user. Enrichment will not run.")
        sys.exit(0)
    month_dt = pd.to_datetime(month, errors="coerce")
    target = client_rows[client_rows["hcb_month"] == month_dt]
    if target.empty:
        latest = client_rows["hcb_month"].max()
        target = client_rows[client_rows["hcb_month"] == latest]
        print(f"  Month {month} not in ref, using latest: {latest}")
    print(f"  Target rows (for enrichment): {len(target)}")
    categories = target["loyalty_cashback_category_nm"].dropna().unique().tolist()
    if not categories:
        categories = ["Супермаркеты", "Аптеки", "Фастфуд", "Такси", "Красота"]
    print(f"  Categories: {len(categories)}")
    # Build enriched pairs (same logic as service)
    template = target.iloc[0]
    enriched = []
    for cat in categories[:15]:
        matched = target[target["loyalty_cashback_category_nm"] == cat]
        row = (matched.iloc[0] if not matched.empty else template).to_dict()
        row["party_rk"] = client_id
        row["hcb_month"] = month_dt
        row["loyalty_cashback_category_nm"] = cat
        row["cb_percent"] = 5.0
        enriched.append(row)
    df = pd.DataFrame(enriched)
    # Recompute _cm_*
    grp = df.groupby(["party_rk", "hcb_month"], sort=False)
    for col in ["offer_score", "cb_percent"]:
        if col not in df.columns:
            df[col] = 0.0
    df["offer_score"] = pd.to_numeric(df["offer_score"], errors="coerce").fillna(0.0)
    df["cb_percent"] = pd.to_numeric(df["cb_percent"], errors="coerce").fillna(0.0)
    for base in ["offer_score", "cb_percent"]:
        df[f"{base}_cm_rank_pct"] = grp[base].rank(method="average", pct=True)
        df[f"{base}_cm_gap_to_max"] = grp[base].transform("max") - df[base]
        mean, std = grp[base].transform("mean"), grp[base].transform("std").fillna(0)
        df[f"{base}_cm_zscore"] = ((df[base] - mean) / std).fillna(0)
    # Bundle features
    if not BUNDLE_PATH.exists():
        print("Bundle not found, skipping feature check.")
        print("Enriched columns:", sorted(df.columns.tolist()))
        return
    bundle = __import__("joblib").load(BUNDLE_PATH)
    feature_num = bundle["feature_num"]
    feature_cat = bundle["feature_cat"]
    all_feat = feature_num + feature_cat
    present = [c for c in all_feat if c in df.columns]
    missing = [c for c in all_feat if c not in df.columns]
    print()
    print("Bundle expects", len(all_feat), "features.")
    print("  Present in enriched df:", len(present))
    print("  Missing (filled 0 / __MISSING__):", len(missing))
    if missing:
        print("  Missing list (first 30):", missing[:30])
    print()
    print("Do values vary across rows (per category)?")
    varies = []
    for c in present:
        n = df[c].nunique()
        if n > 1:
            varies.append(c)
    print("  Varies:", len(varies))
    if varies:
        print("  Columns that vary:", varies[:25])
    else:
        print("  No column varies — all rows get same input except one-hot category. So perCategoryFeatureImportance will be identical except cat__loyalty_cashback_category_nm_*.")
    print()
    print("Sample row (first 20 present features):")
    for c in present[:20]:
        v = df.iloc[0][c]
        print(f"  {c}: {v}")


if __name__ == "__main__":
    main()
