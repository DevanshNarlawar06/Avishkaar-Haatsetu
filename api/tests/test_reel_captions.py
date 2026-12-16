"""Reel captions must stay inside the frame."""

import pytest
from PIL import ImageFont

from app.services.reels.render import SAFE_X, W, _fit, _font

font = _font()
pytestmark = pytest.mark.skipif(font is None, reason="no caption font on this machine")


@pytest.mark.parametrize(
    "text",
    [
        "Handmade",
        "Hand-cut leather, stitched and braided by Kamla Devi in Kolhapur",
        "कोल्हापुर में हाथ से काटी, सिली और गूँथी हुई असली चमड़े की चप्पल",
        "One very long caption that keeps going well past what two lines could ever hold at full size",
    ],
)
def test_caption_fits_the_frame(text: str) -> None:
    rows, size = _fit(text, font, 50)
    face = ImageFont.truetype(font, size)
    assert " ".join(rows) == " ".join(text.split())
    assert all(face.getlength(row) <= W - 2 * SAFE_X for row in rows)


def test_short_caption_keeps_its_size() -> None:
    assert _fit("Handmade", font, 50) == (["Handmade"], 50)
