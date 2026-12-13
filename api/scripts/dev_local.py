"""Run the whole API on a laptop with nothing installed but Python and ffmpeg.

    python scripts/dev_local.py            # port 8000
    python scripts/dev_local.py --port 8100

- SQLite file at data/dev.db instead of Postgres (tables created on start).
- Passport keys generated once and kept in data/dev_keys.json.
- Media served from data/media.
- If GEMINI_API_KEY is not set, DEMO_AI turns on: AI steps return clearly
  labelled sample content so the web app can be exercised end to end.

Never use this for anything real. Production runs on Postgres via Alembic.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--web", default="http://localhost:3000")
    args = parser.parse_args()

    DATA.mkdir(exist_ok=True)
    keys_file = DATA / "dev_keys.json"
    if not keys_file.exists():
        # Not app.services.passport.generate_keypair: importing the app here
        # would read settings before the environment below is set.
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
        from cryptography.hazmat.primitives.serialization import (
            Encoding,
            NoEncryption,
            PrivateFormat,
            PublicFormat,
        )

        key = Ed25519PrivateKey.generate()
        private = key.private_bytes(Encoding.Raw, PrivateFormat.Raw, NoEncryption()).hex()
        public = key.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw).hex()
        keys_file.write_text(json.dumps({"private": private, "public": public}))
    keys = json.loads(keys_file.read_text())

    os.environ.setdefault("ENVIRONMENT", "local")
    os.environ.setdefault("DATABASE_URL", f"sqlite:///{(DATA / 'dev.db').as_posix()}")
    os.environ.setdefault("PASSPORT_PRIVATE_KEY_HEX", keys["private"])
    os.environ.setdefault("PASSPORT_PUBLIC_KEY_HEX", keys["public"])
    os.environ.setdefault("PUBLIC_API_URL", f"http://localhost:{args.port}")
    os.environ.setdefault("PUBLIC_WEB_URL", args.web)
    if not (os.environ.get("GEMINI_API_KEY") or os.environ.get("GEMINI_LISTING_API_KEY")):
        os.environ.setdefault("DEMO_AI", "true")
    # Supabase stays off unless explicitly configured, so files land in data/media.
    os.environ.setdefault("SUPABASE_URL", "")

    sys.path.insert(0, str(ROOT))
    from sqlmodel import SQLModel

    import app.models  # noqa: F401
    from app.db.session import engine

    SQLModel.metadata.create_all(engine)
    print(f"dev API on http://localhost:{args.port}  db={os.environ['DATABASE_URL']}")
    print(f"passport public key: {keys['public']}")
    if os.environ.get("DEMO_AI") == "true":
        print("DEMO_AI is on: AI steps return labelled sample content.")

    import uvicorn

    uvicorn.run("app.main:app", host="127.0.0.1", port=args.port, reload=False)


if __name__ == "__main__":
    main()
