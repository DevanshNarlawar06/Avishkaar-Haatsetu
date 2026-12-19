"""Tests never spend Sarvam credits, whatever key is in the local .env."""

import pytest

from app.core.config import settings


@pytest.fixture(autouse=True)
def no_sarvam_key(monkeypatch):
    monkeypatch.setattr(settings, "SARVAM_API_KEY", "")
