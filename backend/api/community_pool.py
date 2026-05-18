"""
Toplu ürün havuzu API — tüm kullanıcıların paylaştığı taramalar.
"""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from ..core.community_pool import (
    get_entry,
    list_published,
    pool_stats,
    set_publish_for_url,
)

router = APIRouter()


class PublishToggleRequest(BaseModel):
    source_url: str = Field(..., min_length=12, max_length=2600)
    client_id: str = Field(..., min_length=8, max_length=64)
    publish: bool = Field(..., description="Toplu havuzda görünsün mü?")


@router.get(
    "/community/pool",
    summary="Toplu ürün havuzunu listele",
)
async def get_community_pool(
    status: str | None = Query(
        None,
        description="risky | recommended | neutral — filtre",
    ),
    limit: int = Query(100, ge=1, le=200),
):
    if status and status not in ("risky", "recommended", "neutral"):
        raise HTTPException(status_code=400, detail="Geçersiz status filtresi.")
    items = list_published(status=status, limit=limit)
    return {
        "items": items,
        "stats": pool_stats(),
    }


@router.get(
    "/community/pool/{entry_id}",
    summary="Havuz kaydı detayı",
)
async def get_community_pool_item(entry_id: str):
    item = get_entry(entry_id)
    if not item:
        raise HTTPException(status_code=404, detail="Kayıt bulunamadı veya yayında değil.")
    return item


@router.patch(
    "/community/pool/publish",
    summary="Ürünün havuzda yayınını aç/kapat",
)
async def toggle_pool_publish(body: PublishToggleRequest):
    result = set_publish_for_url(body.source_url, body.client_id, body.publish)
    if result is None:
        raise HTTPException(
            status_code=404,
            detail="Bu URL için sizin taramanız bulunamadı. Önce URL denetleme yapın.",
        )
    return result
