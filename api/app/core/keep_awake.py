"""Keep Render's free server from falling asleep.

It stops after 15 minutes without a visit and takes about a minute to start
again, which a maker reads as "the app is broken". A visit to our own public
address counts, so the server pays itself one every ten minutes, from 7 am to
midnight IST. Round the clock would use 744 of the 750 free hours a month that
every free service in the workspace shares; this window uses about 530.

It cannot wake a server that has already stopped. The morning wake-up is
.github/workflows/wake-api.yml, and any visit does it too. Render sets
RENDER_EXTERNAL_URL, so this does nothing elsewhere.
"""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta, timezone

import httpx

from app.core.config import settings
from app.core.logging import get_logger

log = get_logger(__name__)

EVERY_S = 10 * 60
IST = timezone(timedelta(hours=5, minutes=30))  # India has no daylight saving
FROM_HOUR = 7  # awake from this hour, IST, until midnight


def in_waking_hours(now: datetime) -> bool:
    return now.astimezone(IST).hour >= FROM_HOUR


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
            if in_waking_hours(datetime.now(UTC)):
                await knock(client, url)
