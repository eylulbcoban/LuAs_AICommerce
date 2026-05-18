"""
Toplu ürün havuzu — JSON dosyasında kalıcı depolama (demo / eğitim).
"""

from __future__ import annotations

import json
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

_POOL_FILE = Path(__file__).resolve().parent.parent / "data" / "community_pool.json"
_lock = threading.Lock()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _normalize_url(url: str) -> str:
    return (url or "").strip().rstrip("/").lower()


def classify_pool_status(
    risk_level: str,
    avg_fake_score: float,
    suspicious_count: int,
    total_reviews: int,
) -> str:
    """risky | recommended | neutral"""
    if risk_level == "high" or avg_fake_score >= 55:
        return "risky"
    if total_reviews > 0 and suspicious_count / total_reviews >= 0.35:
        return "risky"
    if suspicious_count >= 3 and avg_fake_score >= 40:
        return "risky"

    if (
        risk_level == "low"
        and avg_fake_score < 32
        and suspicious_count == 0
        and total_reviews >= 2
    ):
        return "recommended"
    if (
        risk_level in ("low", "medium")
        and avg_fake_score < 25
        and suspicious_count <= 1
        and total_reviews >= 5
    ):
        return "recommended"

    return "neutral"


def _load() -> dict[str, Any]:
    _POOL_FILE.parent.mkdir(parents=True, exist_ok=True)
    if not _POOL_FILE.exists():
        return {"entries": []}
    try:
        with open(_POOL_FILE, encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict) or "entries" not in data:
            return {"entries": []}
        return data
    except (json.JSONDecodeError, OSError):
        return {"entries": []}


def _save(data: dict[str, Any]) -> None:
    _POOL_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp = _POOL_FILE.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    tmp.replace(_POOL_FILE)


def upsert_scan(
    *,
    client_id: str,
    publish_to_pool: bool,
    product: dict[str, Any],
    summary: dict[str, Any],
    reviews: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Tarama sonucunu havuza ekle veya güncelle. publish_to_pool=False ise kayıt yayınlanmaz."""
    source_url = product.get("source_url") or ""
    norm = _normalize_url(source_url)
    if not norm:
        return None

    pool_status = classify_pool_status(
        summary.get("risk_level", "medium"),
        float(summary.get("avg_fake_score") or 0),
        int(summary.get("suspicious_count") or 0),
        int(summary.get("total_reviews") or 0),
    )

    suspicious = [r for r in reviews if r.get("is_suspicious")]
    snippets: list[str] = []
    for r in sorted(suspicious, key=lambda x: x.get("fake_score", 0), reverse=True)[:3]:
        t = (r.get("text") or "").strip()
        if t:
            snippets.append(t[:180] + ("…" if len(t) > 180 else ""))

    entry = {
        "id": str(uuid.uuid4()),
        "client_id": client_id,
        "source_url": source_url,
        "source_url_norm": norm,
        "scanned_at": _now_iso(),
        "published": bool(publish_to_pool),
        "product": {
            "title": product.get("title", ""),
            "external_source": product.get("external_source", ""),
            "external_product_id": product.get("external_product_id", ""),
            "price_cents": product.get("price_cents"),
            "currency": product.get("currency", "TRY"),
            "sku": product.get("sku", ""),
        },
        "summary": {
            "total_reviews": summary.get("total_reviews", 0),
            "suspicious_count": summary.get("suspicious_count", 0),
            "avg_fake_score": summary.get("avg_fake_score", 0),
            "risk_level": summary.get("risk_level", "medium"),
            "risk_summary_tr": summary.get("risk_summary_tr", ""),
        },
        "pool_status": pool_status,
        "suspicious_snippets": snippets,
    }

    with _lock:
        data = _load()
        entries: list[dict] = data.get("entries") or []
        existing_idx = next(
            (i for i, e in enumerate(entries) if e.get("source_url_norm") == norm),
            None,
        )
        if existing_idx is not None:
            prev = entries[existing_idx]
            entry["id"] = prev.get("id") or entry["id"]
            entry["scanned_at"] = _now_iso()
            entries[existing_idx] = entry
        else:
            entries.insert(0, entry)
        data["entries"] = entries[:500]
        _save(data)

    return entry if publish_to_pool else None


def list_published(*, status: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
    with _lock:
        entries = [e for e in (_load().get("entries") or []) if e.get("published")]
    entries.sort(key=lambda e: e.get("scanned_at", ""), reverse=True)
    if status:
        entries = [e for e in entries if e.get("pool_status") == status]
    return [_public_view(e) for e in entries[:limit]]


def get_entry(entry_id: str) -> dict[str, Any] | None:
    with _lock:
        for e in _load().get("entries") or []:
            if e.get("id") == entry_id and e.get("published"):
                return _public_view(e, detailed=True)
    return None


def set_publish_for_url(source_url: str, client_id: str, publish: bool) -> dict[str, Any] | None:
    norm = _normalize_url(source_url)
    with _lock:
        data = _load()
        for e in data.get("entries") or []:
            if e.get("source_url_norm") == norm and e.get("client_id") == client_id:
                e["published"] = bool(publish)
                _save(data)
                return _public_view(e) if publish else {"id": e.get("id"), "published": False}
    return None


def pool_stats() -> dict[str, int]:
    published = list_published(limit=500)
    return {
        "total": len(published),
        "risky": sum(1 for e in published if e.get("pool_status") == "risky"),
        "recommended": sum(1 for e in published if e.get("pool_status") == "recommended"),
        "neutral": sum(1 for e in published if e.get("pool_status") == "neutral"),
    }


def _public_view(entry: dict[str, Any], detailed: bool = False) -> dict[str, Any]:
    host = ""
    try:
        host = urlparse(entry.get("source_url", "")).hostname or ""
    except Exception:
        pass
    out = {
        "id": entry.get("id"),
        "source_url": entry.get("source_url"),
        "scanned_at": entry.get("scanned_at"),
        "pool_status": entry.get("pool_status"),
        "host": host,
        "product": entry.get("product") or {},
        "summary": entry.get("summary") or {},
    }
    if detailed:
        out["suspicious_snippets"] = entry.get("suspicious_snippets") or []
    return out
