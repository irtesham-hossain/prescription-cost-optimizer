"""
Build the offline medicine list for the app (Search medicine without internet).

Reads the clean CSVs made by clean.py and writes:
    frontend/public/offline/medicines.json   the list (about 1.1 MB, ~310 KB compressed)
    frontend/public/offline/version.json     small file the app checks for updates

Only brands the server could also show are included: with an equivalence group,
a manufacturer and a price above 0. Brands are sorted by brand_id, the same
order the database returns them in, so ties are broken the same way offline.

Prices: if DATABASE_URL is set (the same one the backend uses), the newest
price of every brand is read from the database, so live MedEx prices the app
has already fetched go into the offline list too. Those brands are marked
live with their date. Without DATABASE_URL the 2023 dataset prices are used.

Run from the project folder after clean.py:
    python data/build_offline_pack.py                 (database if DATABASE_URL is set)
    python data/build_offline_pack.py --dataset-only  (ignore the database)
"""
import csv
import os
import sys
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLEAN = ROOT / "data" / "clean"
OUT = ROOT / "frontend" / "public" / "offline"


def dataset_date() -> str:
    text = (ROOT / "data" / "clean.py").read_text(encoding="utf-8")
    m = re.search(r'DATASET_DATE\s*=\s*"([^"]+)"', text)
    return m.group(1) if m else "unknown"


def read(name):
    with open(CLEAN / f"{name}.csv", newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def db_prices():
    """Newest price per brand from Postgres, or None if there is no database."""
    url = os.environ.get("DATABASE_URL")
    if not url or "--dataset-only" in sys.argv:
        return None
    import psycopg  # same driver as the backend
    out = {}
    with psycopg.connect(url) as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT DISTINCT ON (brand_id)
                      brand_id, unit_price, unit_label, compare_price, compare_unit, source, fetched_at
               FROM price_record
               ORDER BY brand_id, fetched_at DESC"""
        )
        for bid, unit_price, unit_label, compare_price, compare_unit, source, fetched in cur.fetchall():
            out[str(bid)] = {
                "unit_price": unit_price or 0, "unit_label": unit_label or "",
                "compare_price": compare_price or 0, "compare_unit": compare_unit or "",
                "live": source == "live",
                "date": fetched.date().isoformat() if fetched else "",
            }
    return out


def main():
    generics = {r["generic_id"]: r for r in read("generic")}
    groups = {r["group_id"]: r for r in read("equivalence_group")}
    makers = {r["manufacturer_id"]: r for r in read("manufacturer")}
    prices = {r["brand_id"]: r for r in read("price_record")}
    from_db = db_prices()
    if from_db:
        prices.update(from_db)  # newest database price wins over the CSV
    live_count = 0

    gen_ids = sorted(generics, key=int)
    gen_index = {g: i for i, g in enumerate(gen_ids)}
    mk_ids = sorted(makers, key=int)
    mk_index = {m: i for i, m in enumerate(mk_ids)}
    units = sorted({p["compare_unit"] for p in prices.values()})
    unit_index = {u: i for i, u in enumerate(units)}

    brands, skipped = [], 0
    for b in sorted(read("brand"), key=lambda r: int(r["brand_id"])):
        p = prices.get(b["brand_id"])
        if not (b["group_id"] in groups and b["manufacturer_id"] in makers and p and float(p["compare_price"] or 0) > 0):
            skipped += 1
            continue
        row = [
            int(b["brand_id"]),
            b["brand_name"],
            int(b["group_id"]),
            mk_index[b["manufacturer_id"]],
            float(p["compare_price"]),
            unit_index[p["compare_unit"]],
            p["unit_label"],
            float(p["unit_price"] or 0),
            float(b["availability_score"] or 0),
        ]
        if p.get("live") is True:
            row += [1, p["date"]]  # [9] live flag, [10] date of that price
            live_count += 1
        brands.append(row)

    data = {
        "dataset_date": dataset_date(),
        "count": len(brands),
        "live_count": live_count,
        # [generic_name, no_substitute (1/0)]
        "generics": [[generics[g]["generic_name"], 1 if generics[g]["no_substitute"] == "True" else 0] for g in gen_ids],
        # [manufacturer_name, quality_tier]
        "manufacturers": [[makers[m]["name"], int(makers[m]["quality_tier"] or 3)] for m in mk_ids],
        "units": units,
        # [group_id, generic index, strength, dosage_form]
        "groups": [[int(k), gen_index[v["generic_id"]], v["strength"], v["dosage_form"]]
                   for k, v in sorted(groups.items(), key=lambda kv: int(kv[0]))],
        # [brand_id, brand_name, group_id, manufacturer index, compare_price, unit index,
        #  unit_label, unit_price, availability_score, (live 1, live date)]
        "brands": brands,
    }
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    version = f'{data["dataset_date"]}.{hashlib.sha1(body.encode()).hexdigest()[:8]}'
    data = {"version": version, **data}
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "medicines.json").write_text(body, encoding="utf-8")
    (OUT / "version.json").write_text(json.dumps({
        "version": version, "dataset_date": data["dataset_date"], "count": len(brands),
        "bytes": len(body.encode()),
    }), encoding="utf-8")
    src = "database" if from_db else "dataset CSV"
    print(f"Wrote {len(brands)} brands ({skipped} skipped, {live_count} with live prices, from {src}), "
          f"{len(body.encode()) // 1024} KB, version {version}")


if __name__ == "__main__":
    main()
