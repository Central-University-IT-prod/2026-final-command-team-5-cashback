"""
Находит party_rk с самой полной метадатой в reference_merged (dano-колонки заполнены).
Читает чанками. Печатает топ-10 для подстановки в DataInitializer.partyRkIds.
"""
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
REF = ROOT / "data" / "reference_merged.csv"
# колонки из dano, по которым считаем "полноту"
RICH_COLS = ["soc_dem___age_bucket", "soc_dem___income_bucket", "soc_dem___gender_cd"]
CHUNK = 200_000
TOP_N = 10

if not REF.exists():
    print("Run build_reference_merged.py first")
    raise SystemExit(1)

# какие из RICH_COLS есть в файле
sample = pd.read_csv(REF, nrows=1)
check_cols = [c for c in RICH_COLS if c in sample.columns]
if not check_cols:
    check_cols = [c for c in sample.columns if "soc_dem" in c][:3]
print("Richness columns:", check_cols)

use_cols = ["party_rk"] + [c for c in check_cols if c in sample.columns]
count_rich = {}
for chunk in pd.read_csv(REF, chunksize=CHUNK, usecols=use_cols, dtype={c: str for c in use_cols}):
    chunk["party_rk"] = pd.to_numeric(chunk["party_rk"], errors="coerce")
    chunk = chunk.dropna(subset=["party_rk"])
    mask = chunk[check_cols[0]].notna()
    if len(check_cols) > 1:
        for c in check_cols[1:]:
            if c in chunk.columns:
                mask = mask & chunk[c].notna()
    for pid in chunk.loc[mask, "party_rk"].unique():
        count_rich[pid] = count_rich.get(pid, 0) + 1

top = sorted(count_rich.items(), key=lambda x: -x[1])[:TOP_N]
print("\nTop", TOP_N, "party_rk by metadata richness (rows with soc_dem filled):")
for pid, cnt in top:
    print(f"  {pid}: {cnt} rows")
ids = [p[0] for p in top]
print("\nJava List.of for DataInitializer:")
print("        List<Long> partyRkIds = List.of(")
print("            " + "L, ".join(map(str, ids[:5])) + "L,")
print("            " + "L, ".join(map(str, ids[5:])) + "L")
print("        );")
