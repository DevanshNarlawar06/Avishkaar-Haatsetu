"""Colour, exposure and framing for e commerce.

Small and unglamorous, and the highest quality per line in the whole image
pipeline. A phone photo taken under a bare bulb reads as amateur mostly because
of white balance, not resolution.
"""

from __future__ import annotations

import io

from app.core.errors import ProviderUnavailableError

# Marketplaces want square. Instagram wants 4:5. Both are supported.
ASPECTS = {"square": (1, 1), "portrait": (4, 5)}
MARGIN = 0.1

# The HaatSetu studio ground: pale haldi yellow where the light comes in (top
# left) to a soft orange (bottom right). Every cut out piece sits on it, so a
# shop of many makers still looks like one shop. Keep it pale: a strong ground
# changes how the colour of the piece reads.
GROUND_LIGHT = (255, 247, 222)
GROUND_DEEP = (252, 225, 190)
SHADOW_COLOUR = (92, 48, 18)
# (down, right, blur, strength), as shares of the canvas.
SHADOWS = ((0.035, 0.02, 0.03, 0.46), (0.008, 0.004, 0.007, 0.34))


def warm_ground(size: tuple[int, int]):
    """The gradient, with a grain too fine to see so it does not show bands."""
    import numpy as np
    from PIL import Image

    w, h = size
    across = np.linspace(0, 1, w, dtype=np.float32)[None, :]
    down = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    t = 0.35 * across + 0.65 * down
    t = (t * t * (3 - 2 * t))[..., None]
    light = np.array(GROUND_LIGHT, np.float32)
    deep = np.array(GROUND_DEEP, np.float32)
    grain = np.random.default_rng(7).uniform(-0.5, 0.5, (h, w, 1)).astype(np.float32)
    pixels = light + (deep - light) * t + grain
    return Image.fromarray(pixels.round().clip(0, 255).astype("uint8"), "RGB")


def _cv():
    try:
        import cv2

        return cv2
    except ImportError as exc:
        raise ProviderUnavailableError("opencv is not installed. pip install '.[ai]'") from exc


def auto_correct(image_bytes: bytes) -> bytes:
    """Grey world white balance, then CLAHE, then a gentle gamma lift."""
    import numpy as np

    cv2 = _cv()

    array = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if image is None:
        raise ProviderUnavailableError("Could not decode image")

    balanced = cv2.xphoto.createGrayworldWB().balanceWhite(image)

    # CLAHE on the lightness channel only. Applying it to R, G and B
    # independently wrecks colour, and that is the usual mistake here.
    lab = cv2.cvtColor(balanced, cv2.COLOR_BGR2LAB)
    lightness, a, b = cv2.split(lab)
    lightness = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(lightness)
    corrected = cv2.cvtColor(cv2.merge((lightness, a, b)), cv2.COLOR_LAB2BGR)

    table = np.array([((i / 255.0) ** (1 / 1.08)) * 255 for i in range(256)]).astype("uint8")
    corrected = cv2.LUT(corrected, table)

    ok, encoded = cv2.imencode(".jpg", corrected, [cv2.IMWRITE_JPEG_QUALITY, 92])
    if not ok:
        raise ProviderUnavailableError("Could not encode corrected image")
    return encoded.tobytes()


def compose_on_canvas(
    cutout_png: bytes,
    aspect: str = "square",
    shadow: bool = True,
) -> bytes:
    """Place a cutout on the warm studio ground, with soft shadows.

    The shadow matters more than it sounds. A cutout floating on a plain ground
    reads as fake. The same cutout with a soft shadow under it reads as studio.
    """
    try:
        from PIL import Image, ImageFilter
    except ImportError as exc:
        raise ProviderUnavailableError("pillow is not installed. pip install '.[ai]'") from exc

    product = Image.open(io.BytesIO(cutout_png)).convert("RGBA")
    product = product.crop(product.getbbox() or (0, 0, *product.size))

    ratio_w, ratio_h = ASPECTS.get(aspect, ASPECTS["square"])
    inner = 1 - 2 * MARGIN
    # The larger of the two, or a tall surahi loses its lid and its base.
    scale = max(
        (product.width / inner) / ratio_w,
        (product.height / inner) / ratio_h,
    )
    canvas_size = (int(ratio_w * scale), int(ratio_h * scale))
    canvas = warm_ground(canvas_size).convert("RGBA")

    x = (canvas_size[0] - product.width) // 2
    y = (canvas_size[1] - product.height) // 2

    if shadow:
        # Two shadows, as in a real studio: a wide soft one thrown down and to
        # the right by a window on the left, and a tight dark one where the
        # piece touches the ground. Brown, because grey looks dirty on yellow.
        for drop, side, spread, strength in SHADOWS:
            # Blurred on the whole canvas, so it fades out instead of ending in a line.
            alpha = Image.new("L", canvas_size, 0)
            alpha.paste(
                product.split()[3],
                (x + int(canvas_size[0] * side), y + int(canvas_size[1] * drop)),
            )
            blur = max(1, canvas_size[0] * spread)
            alpha = alpha.filter(ImageFilter.GaussianBlur(blur)).point(
                [round(v * strength) for v in range(256)]
            )
            layer = Image.new("RGBA", canvas_size, (*SHADOW_COLOUR, 0))
            layer.putalpha(alpha)
            canvas = Image.alpha_composite(canvas, layer)

    canvas.paste(product, (x, y), product)

    buffer = io.BytesIO()
    canvas.convert("RGB").save(buffer, format="JPEG", quality=92)
    return buffer.getvalue()


def light_studio(image_bytes: bytes, size: int = 1200) -> bytes:
    """Pillow only: the last fallback, for a server without opencv or rembg.

    Grey-world white balance, auto levels, a small exposure lift, colour and
    sharpness. The frame is kept exactly (square crop only) so the app's
    before/after slider lines up. No background removal: that needs the
    generative studio (Gemini image model) or rembg.
    """
    try:
        from PIL import Image, ImageEnhance, ImageOps
    except ImportError as exc:
        raise ProviderUnavailableError("Pillow is not installed") from exc

    try:
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(image_bytes))).convert("RGB")
    except Exception as exc:  # unreadable upload
        raise ProviderUnavailableError(f"Could not read the photo: {exc}") from exc

    side = min(img.size)
    left, top = (img.width - side) // 2, (img.height - side) // 2
    img = img.crop((left, top, left + side, top + side)).resize((size, size), Image.LANCZOS)

    # Held to a few percent: full grey-world drains strongly coloured cloth.
    from app.services.images.cutout import gentle_balance

    img = gentle_balance(img)

    img = ImageOps.autocontrast(img, cutoff=1.5)
    img = ImageEnhance.Brightness(img).enhance(1.08)
    img = ImageEnhance.Color(img).enhance(1.2)
    img = ImageEnhance.Sharpness(img).enhance(1.4)

    out = io.BytesIO()
    img.save(out, "JPEG", quality=90)
    return out.getvalue()
