"""
Ortak yorum çıkarma — tüm e-ticaret scraper'ları için.

Sıkı satır doğrulama: yorum metni + kimlik (reviewId veya yazar adı).
Gömülü HTML/JSON ve script etiketlerinden okuma.
"""

from __future__ import annotations

import json
import re
from typing import Any

from bs4 import BeautifulSoup

MIN_REVIEW_LEN = 12

_TEXT_KEYS = (
    "comment",
    "reviewText",
    "reviewBody",
    "text",
    "body",
    "content",
    "contents",
)
_RATING_KEYS = ("rate", "rating", "score", "star", "ratingValue")
_ID_KEYS = ("reviewId", "review_id", "id")
_AUTHOR_KEYS = (
    "userFullName",
    "userName",
    "reviewerName",
    "customerName",
    "maskedBuyerName",
    "buyerName",
    "displayName",
)

# Gömülü SSR: {"reviewImages":{"content":[...]}} veya {"reviews":[...]}
_EMBEDDED_OBJECT_KEYS = (
    ("reviewImages", "content"),
    ("reviews", None),
    ("productReviews", None),
    ("customerReviews", None),
    ("reviewList", None),
    ("userReviews", None),
)

# Yaygın yorum sekmesi path sonları (küçük harf karşılaştırma)
REVIEW_TAB_SUFFIXES = (
    "/yorumlar",
    "/reviews",
    "/degerlendirmeler",
    "/customer-reviews",
    "/product-reviews",
    "/all-reviews",
)


def strict_review_row(d: dict, *, require_review_id: bool = False) -> dict | None:
    """
    Tek dict nesnesi müşteri yorumu satırı mı?
    Metin + (reviewId veya yazar adı; JSON-LD için ayrıca yazar veya id) gerekir.
    """
    if not isinstance(d, dict):
        return None

    item_type = d.get("@type", "")
    is_ld_review = item_type == "Review" or (
        isinstance(item_type, list) and "Review" in item_type
    )

    raw_comment: str | None = None
    for k in _TEXT_KEYS:
        v = d.get(k)
        if isinstance(v, str) and v.strip():
            raw_comment = v
            break

    if not raw_comment and is_ld_review:
        raw_comment = d.get("description")
        if isinstance(raw_comment, str):
            raw_comment = raw_comment.strip() or None

    if not raw_comment:
        return None

    text = raw_comment.strip()
    if len(text) < MIN_REVIEW_LEN or len(text) > 8000:
        return None

    rid = None
    for k in _ID_KEYS:
        v = d.get(k)
        if v is not None and str(v).strip():
            rid = str(v)
            break

    author = None
    for k in _AUTHOR_KEYS:
        v = d.get(k)
        if isinstance(v, str) and len(v.strip()) > 0:
            author = v.strip()
            break
    if author is None:
        auth_obj = d.get("author")
        if isinstance(auth_obj, dict):
            author = auth_obj.get("name") or auth_obj.get("alternateName")
            if isinstance(author, str):
                author = author.strip() or None
        elif isinstance(auth_obj, str) and auth_obj.strip():
            author = auth_obj.strip()

    if require_review_id and rid is None:
        return None
    if is_ld_review and rid is None and author is None:
        return None
    has_identity = rid is not None or author is not None
    if not has_identity:
        return None

    rating = None
    for k in _RATING_KEYS:
        v = d.get(k)
        if isinstance(v, (int, float)):
            rating = int(v)
            break
    if rating is None:
        rr = d.get("reviewRating")
        if isinstance(rr, dict):
            rv = rr.get("ratingValue")
            if isinstance(rv, (int, float, str)):
                try:
                    rating = int(float(rv))
                except (ValueError, TypeError):
                    pass

    out: dict[str, Any] = {"text": text}
    if rating is not None:
        out["rating"] = rating
    if rid is not None:
        out["review_id"] = rid
    return out


def strict_walk_reviews(obj: object, depth: int = 0, max_depth: int = 16) -> list[dict]:
    """JSON ağacında yalnızca sıkı doğrulanmış yorum satırları."""
    found: list[dict] = []
    if depth > max_depth:
        return found
    if isinstance(obj, dict):
        row = strict_review_row(obj)
        if row:
            found.append(row)
        for v in obj.values():
            found.extend(strict_walk_reviews(v, depth + 1, max_depth))
    elif isinstance(obj, list):
        for item in obj:
            found.extend(strict_walk_reviews(item, depth + 1, max_depth))
    return found


def merge_review_batches(batches: list[list[dict]]) -> list[dict]:
    """review_id öncelikli tekilleştirme."""
    merged: dict[str, dict] = {}
    order: list[str] = []

    def _key(r: dict) -> str:
        rid = r.get("review_id")
        if rid:
            return f"id:{rid}"
        return f"t:{(r.get('text') or '').strip()}"

    for batch in batches:
        for r in batch:
            txt = (r.get("text") or "").strip()
            if len(txt) < MIN_REVIEW_LEN:
                continue
            k = _key(r)
            if k in merged:
                continue
            entry: dict = {"text": txt}
            if r.get("rating") is not None:
                entry["rating"] = r["rating"]
            if r.get("review_id"):
                entry["review_id"] = r["review_id"]
            so = r.get("source_origin")
            if isinstance(so, str) and so.strip():
                entry["source_origin"] = so.strip()
            merged[k] = entry
            order.append(k)
    return [merged[k] for k in order]


def tag_origin(batch: list[dict], origin: str) -> list[dict]:
    out: list[dict] = []
    for r in batch:
        if not isinstance(r, dict):
            continue
        x = dict(r)
        x["source_origin"] = origin
        out.append(x)
    return out


def _parse_json_array_at(html: str, start: int) -> list | None:
    lb = html.find("[", start)
    if lb == -1 or lb - start > 80:
        return None
    try:
        data, _ = json.JSONDecoder().raw_decode(html, lb)
        return data if isinstance(data, list) else None
    except json.JSONDecodeError:
        return None


def extract_embedded_review_arrays(html: str) -> list[dict]:
    """
    HTML içindeki gömülü JSON dizilerinden yorumlar (Trendyol reviewImages, reviews, vb.).
    """
    out: list[dict] = []
    seen: set[str] = set()

    for obj_key, array_key in _EMBEDDED_OBJECT_KEYS:
        marker = f'"{obj_key}"'
        idx = 0
        while True:
            idx = html.find(marker, idx)
            if idx == -1:
                break
            if array_key:
                cidx = html.find(f'"{array_key}"', idx)
                if cidx == -1 or cidx - idx > 200:
                    idx += len(marker)
                    continue
                data = _parse_json_array_at(html, cidx)
            else:
                # "reviews": [ doğrudan
                colon = html.find(":", idx)
                if colon == -1:
                    idx += len(marker)
                    continue
                data = _parse_json_array_at(html, colon)
            idx += len(marker)
            if not data:
                continue
            for item in data:
                row = strict_review_row(item) if isinstance(item, dict) else None
                if not row:
                    continue
                rid = row.get("review_id")
                dedupe = f"rid:{rid}" if rid else f"txt:{row['text'][:200]}"
                if dedupe in seen:
                    continue
                seen.add(dedupe)
                out.append(row)
    return out


def extract_reviews_from_api_payload(
    obj: object,
    *,
    require_review_id: bool = True,
) -> list[dict]:
    """API / SSR JSON — yalnızca bilinen yorum listesi anahtarları."""
    found: list[dict] = []
    if isinstance(obj, dict):
        for key in (
            "content",
            "reviews",
            "productReviews",
            "customerReviews",
            "reviewList",
            "userReviews",
        ):
            val = obj.get(key)
            if isinstance(val, list):
                for item in val:
                    if isinstance(item, dict):
                        row = strict_review_row(item, require_review_id=require_review_id)
                        if row:
                            found.append(row)
            elif isinstance(val, dict):
                nested = val.get("content")
                if isinstance(nested, list):
                    for item in nested:
                        if isinstance(item, dict):
                            row = strict_review_row(
                                item, require_review_id=require_review_id
                            )
                            if row:
                                found.append(row)
        for nest in ("result", "data", "product"):
            sub = obj.get(nest)
            if isinstance(sub, dict):
                found.extend(
                    extract_reviews_from_api_payload(
                        sub, require_review_id=require_review_id
                    )
                )
    return found


def _reviews_from_jsonld_node(item: dict) -> list[dict]:
    """JSON-LD Product.review dizisi — rastgele ağaç taraması yok."""
    found: list[dict] = []
    item_type = item.get("@type", "")
    is_product = item_type == "Product" or (
        isinstance(item_type, list) and "Product" in item_type
    )
    if is_product:
        reviews_data = item.get("review", [])
        if isinstance(reviews_data, dict):
            reviews_data = [reviews_data]
        if isinstance(reviews_data, list):
            for rev in reviews_data:
                if isinstance(rev, dict):
                    row = strict_review_row(rev)
                    if row:
                        found.append(row)
    row = strict_review_row(item)
    if row and item.get("@type") in ("Review", ["Review"]):
        found.append(row)
    return found


def extract_script_json_reviews(soup: BeautifulSoup) -> list[dict]:
    """JSON-LD ürün yorumları — __NEXT_DATA__ tam taraması yapılmaz (gürültü riski)."""
    batches: list[dict] = []

    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.string or "")
        except (json.JSONDecodeError, TypeError):
            continue
        items = data if isinstance(data, list) else [data]
        for item in items:
            if isinstance(item, dict):
                batches.extend(_reviews_from_jsonld_node(item))

    return batches


def dedupe_review_list(reviews: list[dict]) -> list[dict]:
    return merge_review_batches([reviews])
