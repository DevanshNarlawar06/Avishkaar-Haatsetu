"""Where kit files go.

1. Supabase Storage, when its key is set.
2. Otherwise the Postgres database, with the disk as a cache. Render wipes the
   disk on every restart and deploy, and photos kept only there were lost.
3. On a laptop with SQLite, just the disk, which lasts.

For 2 and 3 files are served back from /media by main.py.
"""

from __future__ import annotations

import mimetypes
from pathlib import Path
from uuid import uuid4

from app.core.config import settings
from app.core.errors import AppError
from app.db import session as db
from app.models.marketing import MediaFile
from app.services.storage import supabase

API_ROOT = Path(__file__).resolve().parents[3]


def media_root() -> Path:
    root = Path(settings.MEDIA_DIR)
    return root if root.is_absolute() else API_ROOT / root


def kit_path(kit_id: str, kind: str, extension: str) -> str:
    return f"kits/{kit_id}/{kind}/{uuid4().hex}.{extension}"


def _in_database() -> bool:
    return not settings.DATABASE_URL.startswith("sqlite")


def _on_disk(path: str) -> Path | None:
    """The disk location for a media path, or None if it points outside."""
    root = media_root().resolve()
    target = (root / path).resolve()
    return target if target.is_relative_to(root) and target != root else None


def _cache(data: bytes, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    part = target.with_name(f"{target.name}.{uuid4().hex}.part")
    part.write_bytes(data)
    part.replace(target)  # never serve a half-written file


def save(data: bytes, path: str, content_type: str | None = None) -> str:
    """Store bytes and return a URL a browser can open."""
    content_type = content_type or mimetypes.guess_type(path)[0] or "application/octet-stream"
    if supabase.is_configured():
        return supabase.upload(data, path, content_type)

    if _in_database():
        with db.new_session() as session:
            session.merge(MediaFile(path=path, content_type=content_type, data=data))
            session.commit()
    target = _on_disk(path)
    if target is None:
        raise ValueError("media path escapes the media folder")
    _cache(data, target)
    return f"{settings.PUBLIC_API_URL.rstrip('/')}/media/{path}"


def local_file(path: str) -> Path | None:
    """The file for /media/{path}: from disk, else restored from the database."""
    target = _on_disk(path)
    if target is None:
        return None
    if target.is_file():
        return target
    if _in_database():
        with db.new_session() as session:
            row = session.get(MediaFile, path)
            if row is not None:
                _cache(row.data, target)
                return target
    return None


def load(url: str) -> bytes:
    """Read back a file saved by save(), whichever backend holds it.

    Raises AppError when it is gone, so a caller can say so in plain words.
    """
    if "/media/" in url and "/storage/v1/" not in url:
        found = local_file(url.split("/media/", 1)[1])
        if found is None:
            raise AppError("This file is no longer stored")
        return found.read_bytes()
    return supabase.fetch(url)


def extension_for(content_type: str | None, fallback: str) -> str:
    if not content_type:
        return fallback
    guessed = mimetypes.guess_extension(content_type.split(";")[0].strip())
    ext = (guessed or f".{fallback}").lstrip(".")
    return {"jpe": "jpg", "jpeg": "jpg"}.get(ext, ext)
