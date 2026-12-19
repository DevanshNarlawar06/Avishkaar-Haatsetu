"""Keep Render's free server from falling asleep.

It stops after 15 minutes without a visit and takes about a minute to start
again, which a maker reads as "the app is broken". A visit to our own public
address counts, so the server pays itself one every ten minutes.

It cannot wake a server that has already stopped; the web app's first request
does that. Render sets RENDER_EXTERNAL_URL, so this does nothing elsewhere.
"""

from __future__ import annotations

import asyncio

import httpx

from app.core.config import settings
from app.core.logging import get_logger

log = get_logger(__name__)

EVERY_S = 10 * 60


async def knock(client: httpx.AsyncClient, url: str) -> None:
    try:
        res = await client.get(url)
        if res.status_code != 200:
            log.warning("keep_awake_refused", status=res.status_code)
    except httpx.HTTPError as exc:
        log.warning("keep_awake_failed", error=f"{type(exc).__name__}: {exc}"[:160])


async def run() -> None:
    if not settings.KEEP_AWAKE or not settings.RENDER_EXTERNAL_URL:
        return
    url = f"{settings.RENDER_EXTERNAL_URL.rstrip('/')}{settings.API_V1_PREFIX}/health"
    async with httpx.AsyncClient(timeout=30) as client:
        while True:
            await asyncio.sleep(EVERY_S)
            await knock(client, url)
