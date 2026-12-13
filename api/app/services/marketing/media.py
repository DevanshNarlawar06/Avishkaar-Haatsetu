"""Where kit files go: Supabase Storage when configured, local disk otherwise.

Local disk keeps the whole loop working on a laptop with no cloud account,
which is how the web app gets developed and demoed offline. Files are served
back from /media by main.py.
"""

from __future__ import annotations

import mimetypes
from pathlib import Path
from uuid import uuid4

from app.core.config import settings
from app.services.storage import supabase

API_ROOT = Path(__file__).resolve().parents[3]


def media_root() -> Path:
    root = Path(settings.MEDIA_DIR)
    return root if root.is_absolute() else API_ROOT / root


def kit_path(kit_id: str, kind: str, extension: str) -> str:
    return f"kits/{kit_id}/{kind}/{uuid4().hex}.{extension}"


def save(data: bytes, path: str, content_type: str | None = None) -> str:
    """Store bytes and return a URL a browser can open."""
    content_type = content_type or mimetypes.guess_type(path)[0] or "application/octet-stream"
    if supabase.is_configured():
        return supabase.upload(data, path, content_type)

    target = media_root() / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return f"{settings.PUBLIC_API_URL.rstrip('/')}/media/{path}"


def load(url: str) -> bytes:
    """Read back a file saved by save(), whichever backend holds it."""
    prefix = f"{settings.PUBLIC_API_URL.rstrip('/')}/media/"
    if url.startswith(prefix):
        return (media_root() / url[len(prefix) :]).read_bytes()
    return supabase.fetch(url)


def extension_for(content_type: str | None, fallback: str) -> str:
    if not content_type:
        return fallback
    guessed = mimetypes.guess_extension(content_type.split(";")[0].strip())
    ext = (guessed or f".{fallback}").lstrip(".")
    return {"jpe": "jpg", "jpeg": "jpg"}.get(ext, ext)
