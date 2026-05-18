"""
HTTP fetch — Cloudflare korumalı siteler için curl_cffi, diğerleri için httpx.
"""

from __future__ import annotations

import asyncio
from typing import Any
from urllib.parse import urlparse

import httpx

from ..core.config import HTTP_MAX_REDIRECTS, USER_AGENT

# Cloudflare / bot koruması bilinen hostlar
_CF_HOSTS = ("n11.com", "hepsiburada.com", "amazon.com.tr", "amazon.tr")

try:
    from curl_cffi import requests as curl_requests

    _CURL_CFFI = True
except ImportError:
    curl_requests = None  # type: ignore[assignment,misc]
    _CURL_CFFI = False


def _needs_impersonate(hostname: str) -> bool:
    h = (hostname or "").lower()
    return any(needle in h for needle in _CF_HOSTS)


def browser_headers(url: str, *, referer: str | None = None) -> dict[str, str]:
    parsed = urlparse(url)
    origin = f"{parsed.scheme}://{parsed.netloc}"
    return {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.5",
        "Accept-Encoding": "gzip, deflate",
        "Origin": origin,
        "Referer": referer or origin + "/",
    }


def xhr_headers(url: str, *, referer: str) -> dict[str, str]:
    h = browser_headers(url, referer=referer)
    h.update(
        {
            "Accept": "text/html, */*; q=0.01",
            "X-Requested-With": "XMLHttpRequest",
        }
    )
    return h


def _curl_get(
    url: str,
    headers: dict[str, str],
    *,
    timeout: float,
) -> tuple[int, str, str]:
    assert curl_requests is not None
    resp = curl_requests.get(
        url,
        headers=headers,
        impersonate="chrome131",
        timeout=timeout,
        allow_redirects=True,
    )
    return resp.status_code, resp.text, str(resp.url)


async def fetch_text(
    url: str,
    *,
    referer: str | None = None,
    headers: dict[str, str] | None = None,
    timeout: float = 45.0,
    force_impersonate: bool | None = None,
) -> tuple[int, str, str]:
    """
    GET → (status_code, body_text, final_url)
    """
    host = (urlparse(url).hostname or "").lower()
    use_curl = force_impersonate if force_impersonate is not None else _needs_impersonate(host)
    hdrs = headers or browser_headers(url, referer=referer)

    if use_curl and _CURL_CFFI:
        return await asyncio.to_thread(
            _curl_get,
            url,
            hdrs,
            timeout=timeout,
        )

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(timeout, connect=15.0),
        follow_redirects=True,
        max_redirects=HTTP_MAX_REDIRECTS,
    ) as client:
        resp = await client.get(url, headers=hdrs)
        return resp.status_code, resp.text, str(resp.url)


async def fetch_json(
    url: str,
    *,
    referer: str,
    params: dict[str, Any] | None = None,
    timeout: float = 45.0,
    force_impersonate: bool | None = None,
) -> tuple[int, Any, str]:
    """GET JSON — query string params ile."""
    if params:
        from urllib.parse import urlencode

        sep = "&" if "?" in url else "?"
        url = f"{url}{sep}{urlencode(params)}"

    host = (urlparse(url).hostname or "").lower()
    use_curl = force_impersonate if force_impersonate is not None else _needs_impersonate(host)
    hdrs = xhr_headers(url, referer=referer)
    hdrs["Accept"] = "application/json, text/plain, */*"

    if use_curl and _CURL_CFFI:
        status, text, final = await asyncio.to_thread(
            _curl_get,
            url,
            hdrs,
            timeout=timeout,
        )
        import json

        try:
            return status, json.loads(text) if text.strip() else None, final
        except json.JSONDecodeError:
            return status, None, final

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(timeout, connect=15.0),
        follow_redirects=True,
        max_redirects=HTTP_MAX_REDIRECTS,
    ) as client:
        resp = await client.get(url, headers=hdrs, params=params)
        try:
            data = resp.json()
        except Exception:
            data = None
        return resp.status_code, data, str(resp.url)
