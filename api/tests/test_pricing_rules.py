"""The rule based band: no training, craft aware, and never below the floor."""

from app.services.pricing.floor import compute_floor
from app.services.pricing.rules import band, margin_for
from app.services.pricing.service import PriceInput, suggest_price


def _item(**kw):
    base = dict(category="textiles", material="cotton", technique="handwoven",
                state_code="rj", hours_of_work=10, material_cost=500)
    base.update(kw)
    return PriceInput(**base)


def test_a_painting_carries_a_larger_margin_than_a_pickle():
    art = margin_for(_item(category="painting", material="paper", technique="madhubani"))
    food = margin_for(_item(category="food", material="mango", technique="pickle"))
    assert art.mid > food.mid


def test_unknown_craft_gets_the_default_margin():
    margin = margin_for(_item(category="spaceship", material="", technique=""))
    assert margin.label == "handmade goods"


def test_band_is_ordered_and_never_below_the_floor():
    floor = compute_floor(500, 10).floor
    p10, p50, p90, note = band(_item(), floor)
    assert floor <= p10 <= p50 <= p90
    assert "handloom" in note


def test_comparables_pull_the_band_towards_the_market():
    item = _item()
    floor = compute_floor(500, 10).floor
    alone = band(item, floor)[1]
    pricey = band(item, floor, [floor * 4, floor * 5, floor * 6])[1]
    assert pricey > alone
    cheap = band(item, floor, [10, 20, 30])
    assert cheap[0] >= floor  # cheap comparables cannot push it under the wage


def test_two_comparables_are_not_enough_to_move_it():
    floor = compute_floor(500, 10).floor
    assert band(_item(), floor, [99999, 99999]) == band(_item(), floor)


def test_suggest_price_uses_the_rules_when_no_model_is_trained():
    s = suggest_price(_item())
    assert s.model_used is False
    assert s.p10 >= s.floor
    assert s.note.startswith("Based on cost")
