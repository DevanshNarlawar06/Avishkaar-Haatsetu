"""A price band that needs no training.

The learned model needs a few thousand real sales before it is worth trusting,
and we do not have them yet. Until then this gives every piece a sensible band
from three things we always have:

1. The wage floor. Arithmetic, and the number nothing may go below.
2. The usual retail margin for that kind of craft. A painting carries a larger
   margin over its cost than a jar of pickle does, and a buyer expects it to.
   The table below is a starting point, written down so anyone can argue with
   a row of it, which is the point of keeping it out of a model.
3. Real listings on the platform. Once a craft has three or more priced pieces,
   their spread pulls the band towards what buyers are actually paying.

When a trained model exists, service.py uses it instead; nothing here changes.
"""

from __future__ import annotations

import statistics
from dataclasses import dataclass

from app.services.pricing.features import PriceInput


@dataclass(frozen=True)
class Margin:
    """Multipliers over the wage floor: a quick sale, the usual price, a premium buyer."""

    label: str
    low: float
    mid: float
    high: float


# Keyword -> margin. Matched against category, material and technique, first
# hit wins, so put the more specific groups first.
MARGINS: list[tuple[tuple[str, ...], Margin]] = [
    (
        ("painting", "madhubani", "warli", "pattachitra", "gond", "kalamkari", "art", "miniature"),
        Margin("paintings and art", 1.5, 2.2, 3.2),
    ),
    (
        ("jewel", "silver", "brass ornament", "bead", "dokra", "dhokra"),
        Margin("jewellery and metal ornaments", 1.4, 1.9, 2.6),
    ),
    (
        ("silk", "pashmina", "zari", "banarasi", "ikat", "patola", "chanderi", "jamdani"),
        Margin("fine handloom", 1.45, 2.0, 2.8),
    ),
    (
        ("textile", "handloom", "saree", "sari", "cotton", "khadi", "weave", "woven",
         "block print", "embroider", "shawl", "stole", "dupatta", "phulkari", "chikan"),
        Margin("handloom and textiles", 1.35, 1.75, 2.4),
    ),
    (
        ("wood", "carv", "sandalwood", "lacquer", "toy"),
        Margin("woodwork", 1.35, 1.8, 2.5),
    ),
    (
        ("metal", "brass", "bell metal", "copper", "bidri", "iron"),
        Margin("metalwork", 1.35, 1.8, 2.5),
    ),
    (
        ("pottery", "terracotta", "ceramic", "clay", "stone"),
        Margin("pottery and stone", 1.3, 1.6, 2.1),
    ),
    (
        ("bamboo", "cane", "jute", "grass", "basket", "sabai", "coir", "leather"),
        Margin("bamboo, cane and natural fibre", 1.3, 1.6, 2.1),
    ),
    (
        ("pickle", "honey", "spice", "masala", "food", "millet", "rice", "tea", "coffee",
         "jaggery", "papad", "snack", "oil", "ghee", "produce", "organic"),
        Margin("food and farm produce", 1.15, 1.35, 1.6),
    ),
]

DEFAULT = Margin("handmade goods", 1.25, 1.55, 2.0)

# Words that, said by the maker, mark a piece buyers pay more for. A small
# nudge, not a second margin: it should move the band, not double it.
PREMIUM_WORDS = ("gi tag", "gi-tagged", "geographical indication", "natural dye",
                 "vegetable dye", "hand-spun", "handspun", "heirloom", "award")
PREMIUM = 1.1

MIN_COMPARABLES = 3


def margin_for(item: PriceInput) -> Margin:
    text = " ".join(
        x.lower() for x in (item.category, item.material, item.technique, item.title) if x
    )
    for words, margin in MARGINS:
        if any(w in text for w in words):
            return margin
    return DEFAULT


def has_premium(item: PriceInput) -> bool:
    text = " ".join(x.lower() for x in (item.title, item.description, item.technique) if x)
    return any(w in text for w in PREMIUM_WORDS)


def band(
    item: PriceInput, floor: int, comparable_prices: list[int] | None = None
) -> tuple[int, int, int, str]:
    """(p10, p50, p90, note). Never below the floor; service.py enforces that again."""
    m = margin_for(item)
    lift = PREMIUM if has_premium(item) else 1.0
    p10, p50, p90 = (floor * m.low * lift, floor * m.mid * lift, floor * m.high * lift)
    note = f"Based on cost and the usual margin for {m.label}"

    prices = sorted(p for p in (comparable_prices or []) if p and p > 0)
    if len(prices) >= MIN_COMPARABLES:
        q1, q2, q3 = statistics.quantiles(prices, n=4, method="inclusive")
        # Half what buyers pay for similar pieces, half what this piece costs to
        # make with a fair margin. Neither alone is right: comparables ignore
        # this piece's hours, and the margin table ignores the market.
        p10, p50, p90 = (p10 + q1) / 2, (p50 + q2) / 2, (p90 + q3) / 2
        note = f"Based on cost, the usual margin for {m.label}, and {len(prices)} similar pieces"

    p10 = max(round(p10), floor)
    p50 = max(round(p50), p10)
    p90 = max(round(p90), p50)
    return p10, p50, p90, note
