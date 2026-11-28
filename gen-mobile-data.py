#!/usr/bin/env python3
"""生成 site/js/mobile-data.js：把 data/products.json 内联成手机端可直接使用的数据。

手机端是静态单页，不请求 data/ 目录（那不在发布目录里）。
改完 data/products.json 后重跑：python3 gen-mobile-data.py
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "data" / "products.json"
OUT = ROOT / "site" / "js" / "mobile-data.js"

CAT_EN = {
    "守光灯具": "Light Keeper",
    "茶器": "Tea Ware",
    "花器": "Vessels",
    "马克杯": "Mugs",
    "香炉": "Incense",
    "茶盘": "Tea Trays",
    "摆件": "Sculpture",
}


def main() -> None:
    products = json.loads(SRC.read_text(encoding="utf-8"))["products"]
    rows = []
    for p in products:
        imgs = [i.strip() for i in (p.get("images") or []) if i.strip()]
        slug = p.get("slug") or p.get("product_id")
        thumb = p.get("mobile_thumb") or f"assets/photos/mobile/{slug}-m.jpg"
        rows.append({
            "id": p.get("product_id") or slug,
            "slug": slug,
            "zh": p.get("product_name") or "",
            "en": p.get("product_name_en") or p.get("product_name") or "",
            "cat": p.get("category") or "",
            "catEn": p.get("category_en") or CAT_EN.get(p.get("category") or "", ""),
            "filter": p.get("filter") or "",
            "price": float(p.get("price") or 0),
            "descZh": p.get("description") or "",
            "descEn": p.get("description_en") or p.get("description") or "",
            "imgs": [f"assets/photos/product/{i}" for i in imgs],
            "thumb": thumb,
            "avail": p.get("availability") or "",
            "sold": bool(__import__("re").search(
                r"已售出|售罄|已售完|sold\s*out|unavailable|out_of_stock",
                str(p.get("availability") or ""), __import__("re").I)),
        })

    body = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(
        "/* 由 gen-mobile-data.py 生成，勿手改 */\nwindow.QY_PRODUCTS=" + body + ";\n",
        encoding="utf-8",
    )
    missing = [r["slug"] for r in rows if not (ROOT / "site" / r["thumb"]).is_file()]
    print(f"wrote {OUT.relative_to(ROOT)} · {len(rows)} products · missing thumbs: {len(missing)}")
    if missing:
        print("  ", ", ".join(missing[:10]))


if __name__ == "__main__":
    main()
