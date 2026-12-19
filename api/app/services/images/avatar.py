"""A painted Indian portrait of the artisan, drawn from her own photo."""

from __future__ import annotations

import base64
import io

import httpx

from app.core.config import settings
from app.core.errors import AppError, ProviderUnavailableError
from app.core.logging import get_logger

log = get_logger(__name__)

TIMEOUT = 90

PROMPT = """Turn the person in image 0 into a warm, cheerful, artistic Indian
profile avatar.

Keep them recognisably themselves: face shape, gender presentation, hairstyle,
facial hair, glasses, head covering, bindi and jewellery as they appear in the
photo. Their skin is exactly the same deep or light shade as in image 0, never
paler. They look exactly their real age: keep every wrinkle, line under the
eyes, spot and grey hair. Do not slim the face or add features they do not have.

Style: hand painted illustration inspired by Indian folk art, with a soft
painterly face, confident outlines, a friendly smile, and a festive palette of
terracotta, turmeric, indigo and leaf green. Behind them, a circular backdrop
of delicate Madhubani-style floral and leaf motifs.

Head and shoulders, centred, facing the viewer, with room around the head so it
can be cropped to a circle. No text, letters, logos or watermark. If there are
several people, draw only the most prominent one."""


def prepare_photo(data: bytes) -> bytes:
    """An upright JPEG no larger than 1280 px, without the camera's metadata
    (which can carry the location of her home)."""
    from PIL import Image, ImageOps

    try:
        with Image.open(io.BytesIO(data)) as img:
            upright = ImageOps.exif_transpose(img).convert("RGB")
            upright.thumbnail((1280, 1280))
            out = io.BytesIO()
            upright.save(out, "JPEG", quality=90)
    except Exception as exc:  # noqa: BLE001 - Pillow raises many types
        raise AppError("This file is not a photo we can read") from exc
    return out.getvalue()


def _reference(photo: bytes) -> bytes:
    """The model only takes input images smaller than 512x512."""
    from PIL import Image

    with Image.open(io.BytesIO(photo)) as img:
        img.thumbnail((511, 511))
        out = io.BytesIO()
        img.save(out, "JPEG", quality=92)
    return out.getvalue()


def draw(photo: bytes) -> bytes:
    """Return the avatar as image bytes. Takes some seconds."""
    account, token = settings.CLOUDFLARE_ACCOUNT_ID, settings.CLOUDFLARE_API_TOKEN
    if not (account and token):
        raise ProviderUnavailableError("The avatar maker is not set up yet")
    try:
        response = httpx.post(
            f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{settings.AVATAR_MODEL}",
            headers={"authorization": f"Bearer {token}"},
            data={"prompt": PROMPT, "width": "1024", "height": "1024"},
            files={"input_image_0": ("photo.jpg", _reference(photo), "image/jpeg")},
            timeout=TIMEOUT,
        )
        response.raise_for_status()
        body = response.json()
        return base64.b64decode((body.get("result") or body)["image"], validate=True)
    except httpx.HTTPStatusError as exc:
        status, text = exc.response.status_code, exc.response.text[:300]
        log.error("avatar_generation_failed", status=status, error=text)
        if status == 429:
            raise ProviderUnavailableError(
                "Today's free portraits are used up. Please try again tomorrow."
            ) from exc
        raise ProviderUnavailableError("Could not paint your portrait. Please try again.") from exc
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as exc:
        log.error("avatar_generation_failed", error=str(exc)[:300])
        raise ProviderUnavailableError("Could not paint your portrait. Please try again.") from exc
