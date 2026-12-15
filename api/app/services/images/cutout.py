"""The studio photo with no paid model.

Gemini's image models allow zero requests on the free tier, so the generative
studio (generate.py) only runs on a billed key. This is what every other key
gets: a small segmentation model bundled with the app (models/README.md).

A cutout is right for a vase and wrong for a shawl: on flat cloth the model
cuts the printed elephant out of the fabric. So only a photo of a standalone
object is cut out, and only when the mask looks sure. Everything else keeps
its whole frame and gets its light and colour tidied. Never ship a damaged
picture of her work to look clever.
"""

from __future__ import annotations

import io
from functools import lru_cache
from pathlib import Path

from app.core.errors import ProviderUnavailableError
from app.core.logging import get_logger

log = get_logger(__name__)

MODEL = Path(__file__).parent / "models" / "u2netp.onnx"
MAX_SIDE = 1600
GROUND = (250, 248, 245)


def normalise(data: bytes, max_side: int = MAX_SIDE) -> bytes:
    """Upright, at most `max_side`, JPEG. Phone photos arrive sideways and huge."""
    from PIL import Image, ImageOps

    try:
        img = Image.open(io.BytesIO(data))
        img.draft("RGB", (max_side * 2, max_side * 2))  # decode big JPEGs small
        img = ImageOps.exif_transpose(img)
        if img.mode in ("RGBA", "LA", "P"):
            rgba = img.convert("RGBA")
            img = Image.new("RGB", rgba.size, "white")
            img.paste(rgba, mask=rgba.split()[3])
        img = img.convert("RGB")
        img.thumbnail((max_side, max_side), Image.LANCZOS)
    except Exception as exc:  # noqa: BLE001 - Pillow raises many types
        raise ProviderUnavailableError("This photo could not be read. Try another one.") from exc
    return _jpeg(img)


def _jpeg(img) -> bytes:
    out = io.BytesIO()
    img.save(out, "JPEG", quality=88, optimize=True)
    return out.getvalue()


def gentle_balance(img, limit: float = 0.06):
    """Grey-world white balance, held to a few percent.

    Unlimited, it assumes the average of a photo is grey and drains the colour
    from an all-purple bandhani. Held, it only takes the edge off a bulb's cast.
    """
    from PIL import Image, ImageStat

    means = ImageStat.Stat(img).mean
    grey = sum(means) / 3
    bands = []
    for band, mean in zip(img.split(), means, strict=True):
        gain = min(1 + limit, max(1 - limit, grey / max(mean, 1)))
        bands.append(band.point([min(255, round(v * gain)) for v in range(256)]))
    return Image.merge("RGB", bands)


def tidy(data: bytes) -> bytes:
    """The whole photo, better lit. Nothing cropped, nothing removed."""
    from PIL import Image, ImageEnhance, ImageOps, ImageStat

    img = gentle_balance(Image.open(io.BytesIO(normalise(data))))
    # Half way to full contrast: all the way burns out the white dots in bandhani.
    img = Image.blend(img, ImageOps.autocontrast(img, cutoff=0.5, preserve_tone=True), 0.5)
    light = ImageStat.Stat(img.convert("L")).mean[0]
    if light < 115:
        img = ImageEnhance.Brightness(img).enhance(min(1.25, 115 / max(light, 1)))
    return _jpeg(ImageEnhance.Sharpness(img).enhance(1.15))


@lru_cache(maxsize=1)
def _session():
    try:
        import onnxruntime as ort
    except ImportError as exc:
        raise ProviderUnavailableError("onnxruntime is not installed") from exc
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    options.enable_cpu_mem_arena = False  # give the memory back between photos
    return ort.InferenceSession(str(MODEL), options, providers=["CPUExecutionProvider"])


def _mask(img):
    import numpy as np
    from PIL import Image

    a = np.asarray(img.resize((320, 320), Image.LANCZOS), np.float32)
    a = (a / max(float(a.max()), 1.0) - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    session = _session()
    feed = {session.get_inputs()[0].name: a.transpose(2, 0, 1)[None].astype(np.float32)}
    m = session.run(None, feed)[0][0, 0]
    return (m - m.min()) / (float(m.max() - m.min()) + 1e-6)


def _drop_scraps(m):
    """Remove bits of background the model left behind, far smaller than the piece."""
    import numpy as np
    from PIL import Image, ImageDraw

    labels = Image.fromarray(((m > 0.3) * 255).astype("uint8"))
    blobs = []
    while len(blobs) < 60:
        left = np.argwhere(np.asarray(labels) == 255)
        if not len(left):
            break
        y, x = left[0]
        ImageDraw.floodfill(labels, (int(x), int(y)), 128)
        blob = np.asarray(labels) == 128
        blobs.append(blob)
        labels.paste(0, mask=Image.fromarray((blob * 255).astype("uint8")))
    if len(blobs) < 2:
        return m
    biggest = max(int(b.sum()) for b in blobs)
    out = m.copy()
    for blob in blobs:
        if blob.sum() < 0.05 * biggest:
            out[blob] = 0
    return out


def mask_is_sure(m) -> bool:
    """One clear object, most of it in frame."""
    solid = m > 0.5
    unsure = float(((m > 0.2) & (m < 0.8)).mean())
    edges = [solid[0], solid[-1], solid[:, 0], solid[:, -1]]
    cut_off = sum(float(edge.mean()) > 0.25 for edge in edges)
    return 0.08 <= float(solid.mean()) <= 0.85 and unsure <= 0.08 and cut_off <= 1


def cut_out(data: bytes) -> bytes | None:
    """The object on a clean ground with a soft shadow, or None when unsure."""
    from PIL import Image

    from app.services.images.enhance import compose_on_canvas

    img = Image.open(io.BytesIO(normalise(data)))
    m = _mask(img)
    if not mask_is_sure(m):
        return None
    # Steepen the edge a little: the mask is 320 px and scales up soft.
    m = _drop_scraps(m)
    alpha = ((m - 0.25) / 0.5).clip(0, 1) * 255
    big = Image.fromarray(alpha.astype("uint8")).resize(img.size, Image.BICUBIC)
    big = big.point([0 if v < 10 else v for v in range(256)])
    cut = gentle_balance(img).convert("RGBA")
    cut.putalpha(big)
    buffer = io.BytesIO()
    cut.save(buffer, "PNG")
    return compose_on_canvas(buffer.getvalue(), background=GROUND)


def studio(data: bytes, standalone: bool) -> tuple[bytes, str]:
    """(jpeg, "cutout" | "tidied"). `standalone`: one object, not flat cloth."""
    if standalone:
        try:
            done = cut_out(data)
            if done is not None:
                return done, "cutout"
        except Exception as exc:  # noqa: BLE001 - tidying is always available
            log.warning("cutout_failed", error=str(exc)[:200])
    return tidy(data), "tidied"
