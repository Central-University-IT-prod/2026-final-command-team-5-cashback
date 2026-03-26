"""Inspect dano.xlsx without loading full file: openpyxl read_only, row-by-row."""
from pathlib import Path

try:
    from openpyxl import load_workbook
except ImportError:
    print("pip install openpyxl")
    raise

p = Path(__file__).resolve().parent / "dano.xlsx"
if not p.exists():
    print("File not found:", p.absolute())
    raise SystemExit(1)

TARGET_IDS = {46018, 95514}
MAX_SAMPLE_ROWS = 2  # keep first N rows per id for display

wb = load_workbook(p, read_only=True, data_only=True)
ws = wb.active
# header
header = [cell.value for cell in next(ws.iter_rows(min_row=1, max_row=1))]
print("Columns:", header)
print()

try:
    client_col = header.index("client_id") if "client_id" in header else header.index("party_rk")
except ValueError:
    client_col = 0
    print("No client_id/party_rk column, using first column index 0")

counts = {pid: 0 for pid in TARGET_IDS}
samples = {pid: [] for pid in TARGET_IDS}
row_num = 0
for row in ws.iter_rows(min_row=2, values_only=True):
    row_num += 1
    if row_num % 100000 == 0:
        print(f"  ... row {row_num}", flush=True)
    try:
        val = row[client_col]
        if val is not None:
            try:
                pid = int(float(val))
            except (TypeError, ValueError):
                continue
            if pid in TARGET_IDS:
                counts[pid] += 1
                if len(samples[pid]) < MAX_SAMPLE_ROWS:
                    samples[pid].append(row)
    except IndexError:
        continue

wb.close()

print()
for pid in TARGET_IDS:
    print(f"client_id {pid} rows: {counts[pid]}")
print()
print("Sample rows (first 18 cols) for 46018:")
for r in samples[46018]:
    print(r[:18])
print("Sample rows for 95514:")
for r in samples[95514]:
    print(r[:18])
