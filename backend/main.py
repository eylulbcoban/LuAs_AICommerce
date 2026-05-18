"""
LuAs AI Commerce Guard — FastAPI Backend

Demo / eğitim amaçlı ürün URL denetleme servisi.

⚠️ YASAL NOT: Üçüncü taraf sitelerden otomatik veri çekimi ilgili sitenin
   Kullanım Koşulları'nı ve KVKK/GDPR düzenlemelerini ihlal edebilir.
   Bu uygulama demo/eğitim amaçlıdır. Üretimde rate limiting, izin,
   cache ve loglama politikası eklenmelidir.
"""

from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.auth import router as auth_router
from .api.product_import import router as product_router
from .api.community_pool import router as community_router
from .core.users_db import init_users_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_dotenv()
    init_users_db()
    yield


app = FastAPI(
    title="LuAs AI Commerce Guard",
    description="Ürün URL denetleme ve yorum analiz servisi",
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ───────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Router'lar ─────────────────────────────────────────────
app.include_router(auth_router, prefix="/integrations/auth", tags=["Auth"])
app.include_router(product_router, prefix="/integrations", tags=["Product Import"])
app.include_router(community_router, prefix="/integrations", tags=["Community Pool"])


# ── Health Check ───────────────────────────────────────────
@app.get("/health", tags=["System"])
async def health_check():
    return {"status": "ok", "service": "LuAs AI Commerce Guard"}
