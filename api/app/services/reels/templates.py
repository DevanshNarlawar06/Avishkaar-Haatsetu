"""Shot-list templates. Plain data, so they can be tuned without code changes
to the renderer, and translated by people who know the craft."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ShotTemplate:
    key: str
    kind: str  # hands | detail | material | piece | maker | process
    seconds: float
    prompt_hi: str
    prompt_en: str


TEMPLATES: dict[str, dict] = {
    "making_of": {
        "title_hi": "बनाने की कहानी",
        "title_en": "How I make it",
        "shots": [
            ShotTemplate(
                "hands",
                "hands",
                4.5,
                "काम करते हुए अपने हाथ दिखाइए, 5 सेकंड",
                "Film your hands at work, 5 seconds",
            ),
            ShotTemplate(
                "detail",
                "detail",
                3.5,
                "बारीक काम को पास से दिखाइए",
                "Move close to show the fine detail",
            ),
            ShotTemplate(
                "material",
                "material",
                3.0,
                "धागा, मिट्टी या औज़ार दिखाइए",
                "Show the thread, clay or tool you use",
            ),
            ShotTemplate(
                "piece",
                "piece",
                4.5,
                "तैयार चीज़ को धीरे-धीरे घुमाइए",
                "Hold the finished piece and turn it slowly",
            ),
        ],
    },
    "before_after": {
        "title_hi": "पहले और बाद",
        "title_en": "Before and after",
        "shots": [
            ShotTemplate(
                "raw",
                "material",
                3.5,
                "शुरू का कच्चा सामान दिखाइए",
                "Show the raw material you start with",
            ),
            ShotTemplate(
                "work", "process", 5.0, "बीच का काम दिखाइए", "Show the work in the middle"
            ),
            ShotTemplate("piece", "piece", 5.0, "तैयार चीज़ दिखाइए", "Show the finished piece"),
        ],
    },
    "meet_maker": {
        "title_hi": "मुझसे मिलिए",
        "title_en": "Meet the maker",
        "shots": [
            ShotTemplate(
                "maker",
                "maker",
                4.0,
                "कैमरे की ओर देखकर अपना नाम और गाँव बताइए",
                "Look at the camera and say your name and village",
            ),
            ShotTemplate(
                "hands", "hands", 4.5, "काम करते हुए अपने हाथ दिखाइए", "Film your hands at work"
            ),
            ShotTemplate(
                "piece", "piece", 4.5, "तैयार चीज़ को धीरे-धीरे घुमाइए", "Turn the finished piece slowly"
            ),
        ],
    },
}

# The words above the piece's name at the start of the reel: (English, Hindi).
KICKERS = {
    "making_of": ("POV: you make", "आप बना रहे हैं"),
    "before_after": ("Before and after", "पहले और बाद"),
    "meet_maker": ("Meet the maker of", "मिलिए कारीगर से"),
}


def kicker(template: str, headline: str) -> str:
    english, hindi = KICKERS.get(template, KICKERS["making_of"])
    return hindi if any("\u0900" <= ch <= "\u097f" for ch in headline) else english


# "voice" drops the video's own sound; "mix" and "ambient" keep it. Every reel has music.
AUDIO_MODES = ("voice", "ambient", "mix")
MIN_VIDEO_SHOTS = 2
MAX_SHOTS = 5
