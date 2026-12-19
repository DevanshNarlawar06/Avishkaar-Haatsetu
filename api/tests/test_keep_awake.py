"""The free server visits itself so Render does not put it to sleep."""

import asyncio
from datetime import UTC, datetime

import pytest

from app.core import keep_awake
from app.core.config import settings


def test_nothing_happens_off_render(monkeypatch):
    monkeypatch.setattr(settings, "RENDER_EXTERNAL_URL", "")
    asyncio.run(asyncio.wait_for(keep_awake.run(), timeout=1))


def test_on_render_it_visits_its_public_health_address(monkeypatch):
    seen = []

    async def fake_knock(client, url):
        seen.append(url)
        if len(seen) == 2:
            raise asyncio.CancelledError

    monkeypatch.setattr(settings, "RENDER_EXTERNAL_URL", "https://x.onrender.com")
    monkeypatch.setattr(keep_awake, "EVERY_S", 0)
    monkeypatch.setattr(keep_awake, "in_waking_hours", lambda now: True)
    monkeypatch.setattr(keep_awake, "knock", fake_knock)
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(keep_awake.run())
    assert seen == ["https://x.onrender.com/api/v1/health"] * 2


@pytest.mark.parametrize(
    ("utc", "awake"),
    [("01:29", False), ("01:30", True), ("12:00", True), ("18:29", True), ("18:30", False)],
)
def test_awake_from_seven_to_midnight_ist(utc, awake):
    now = datetime.fromisoformat(f"2026-12-19T{utc}:00").replace(tzinfo=UTC)
    assert keep_awake.in_waking_hours(now) is awake
