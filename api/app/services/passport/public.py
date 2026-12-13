"""What a buyer sees when she scans a passport.

The QR is a link, because a buyer's phone camera opens links and nothing else.
The signed bytes ride in the fragment (after #), which browsers never send to
a server: the passport page verifies the signature right there in the browser
against the pinned public key, so it still proves origin if our API is down,
and the scan itself reveals nothing to us beyond the page load.

  https://<web>/p/<product_id>#<payload_b64>.<signature_b64>
"""

from __future__ import annotations

import io
import uuid

from app.core.config import settings


def passport_url(product_id: uuid.UUID | str, qr_content: str | None = None) -> str:
    base = f"{settings.PUBLIC_WEB_URL.rstrip('/')}/p/{product_id}"
    return f"{base}#{qr_content}" if qr_content else base


def qr_png(data: str, scale: int = 8) -> bytes:
    import segno

    out = io.BytesIO()
    segno.make(data, error="m").save(
        out, kind="png", scale=scale, border=2, dark="#1F2E6B", light="#F6F1E6"
    )
    return out.getvalue()


def qr_svg(data: str, scale: int = 6) -> str:
    import segno

    out = io.BytesIO()
    segno.make(data, error="m").save(
        out, kind="svg", scale=scale, border=2, dark="#1F2E6B", light="#F6F1E6", xmldecl=False
    )
    return out.getvalue().decode()
