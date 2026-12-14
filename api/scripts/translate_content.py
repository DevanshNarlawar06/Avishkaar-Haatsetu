"""Translate the web app's copy into every scheduled language, once.

    python scripts/translate_content.py            # only languages not done yet
    python scripts/translate_content.py --force    # redo them all
    python scripts/translate_content.py --only ta  # one language

Reads web/src/content/home/en.json and writes <code>.json beside it. hi.json is
hand-written and never overwritten. The output is committed, so the landing page
needs no provider at run time and loads as fast in Santali as in English.

Uses Bhashini when BHASHINI_* keys are set in api/.env, Gemini otherwise.
Have a speaker of the language read the result before a real launch.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT.parent / "web" / "src" / "content" / "home"
HAND_WRITTEN = {"en", "hi"}


def _leaves(node, path=()):
    if isinstance(node, str):
        yield path, node
    elif isinstance(node, list):
        for i, v in enumerate(node):
            yield from _leaves(v, (*path, i))
    elif isinstance(node, dict):
        for k, v in node.items():
            yield from _leaves(v, (*path, k))


def _put(node, path, value):
    for key in path[:-1]:
        node = node[key]
    node[path[-1]] = value


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--only", default="")
    args = parser.parse_args()

    from dotenv import dotenv_values

    for k, v in dotenv_values(ROOT / ".env").items():
        if v:
            os.environ.setdefault(k, v)
    os.environ.setdefault("DATABASE_URL", "sqlite://")
    sys.path.insert(0, str(ROOT))

    from app.services.i18n.languages import LANGUAGES
    from app.services.i18n.translate import translate_many

    source = json.loads((CONTENT / "en.json").read_text(encoding="utf-8"))
    leaves = list(_leaves(source))
    texts = [t for _, t in leaves]

    for lang in LANGUAGES:
        if lang.code in HAND_WRITTEN or (args.only and lang.code != args.only):
            continue
        out = CONTENT / f"{lang.code}.json"
        if out.exists() and not args.force:
            continue
        done = translate_many(texts, lang.code)
        if done == texts:
            print(f"{lang.code}: no provider answered, skipped")
            continue
        copy = json.loads(json.dumps(source))
        for (path, _), value in zip(leaves, done, strict=True):
            _put(copy, path, value)
        out.write_text(json.dumps(copy, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{lang.code}: {lang.english} written")


if __name__ == "__main__":
    main()
