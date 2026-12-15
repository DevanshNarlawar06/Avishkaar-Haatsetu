"""Puts the three pricing layers together.

Layer one is the wage floor, which is arithmetic and non negotiable.
Layer two is the market band: LightGBM once it has been trained on real sales,
and until then the rule based band in rules.py, which needs no training.
Layer three reconciles them, and the floor always wins.
"""

from dataclasses import dataclass

from app.core.logging import get_logger
from app.services.pricing import rules
from app.services.pricing.features import PriceInput
from app.services.pricing.floor import FloorBreakdown, compute_floor
from app.services.pricing.model import PriceBandModel

log = get_logger(__name__)

_model = PriceBandModel()


@dataclass
class PriceSuggestion:
    p10: int
    p50: int
    p90: int
    floor: int
    breakdown: FloorBreakdown
    model_used: bool
    lifted_to_floor: bool
    note: str


def suggest_price(
    item: PriceInput,
    wage_per_hour: int | None = None,
    comparable_prices: list[int] | None = None,
) -> PriceSuggestion:
    breakdown = compute_floor(item.material_cost, item.hours_of_work, wage_per_hour)
    floor = breakdown.floor

    model_used = False
    note = ""
    if _model.is_trained:
        try:
            p10, p50, p90 = (int(round(v)) for v in _model.predict([item])[0])
            model_used = True
        except (FileNotFoundError, ImportError, ValueError, OSError) as exc:
            # OSError matters as much as the others. LightGBM's wheel does not
            # bundle libomp, so on a machine without it `import lightgbm` fails
            # at dlopen. Pricing must degrade rather than return a 500.
            log.warning("price_model_unavailable", error=str(exc))
    if not model_used:
        p10, p50, p90, note = rules.band(item, floor, comparable_prices)

    # The whole ethical position in three lines. The market may push a price
    # up. Nothing in this system can push it below the maker's wage.
    lifted = p10 < floor
    p10 = max(p10, floor)
    p50 = max(p50, p10)
    p90 = max(p90, p50)

    if lifted:
        note = "Raised to the fair wage floor"
    elif model_used:
        note = "Based on comparable sales"

    return PriceSuggestion(
        p10=p10,
        p50=p50,
        p90=p90,
        floor=floor,
        breakdown=breakdown,
        model_used=model_used,
        lifted_to_floor=lifted,
        note=note,
    )


def validate_price(price: int, material_cost: int, hours_of_work: float) -> int:
    """Reject a price below the floor. Called before a listing is published."""
    from app.core.errors import BelowWageFloorError

    floor = compute_floor(material_cost, hours_of_work).floor
    if price < floor:
        raise BelowWageFloorError(
            f"A price of {price} is below the fair wage floor of {floor} "
            f"for {hours_of_work} hours of work."
        )
    return price
