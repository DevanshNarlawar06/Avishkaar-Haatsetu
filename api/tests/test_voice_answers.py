"""One question at a time: values, follow-ups, and the kit taking answers."""

from __future__ import annotations

import pytest
from fastapi import HTTPException

from app.api.v1.routes.kits import _parse_answers
from app.core.errors import ProviderUnavailableError
from app.services.ai import answers


def test_plain_numbers_need_no_model(monkeypatch):
    def boom(*a, **k):
        raise AssertionError("no model call for a plain number")

    monkeypatch.setattr(answers, "_extract", boom)
    assert answers.value_of("years_experience", "about 22 years").value == 22


def test_a_vague_story_answer_gets_one_follow_up(monkeypatch):
    monkeypatch.setattr(
        answers, "_extract", lambda s, t: {"value": t, "follow_up": "Which material is it?"}
    )
    heard = answers.value_of("what", "It is a thing I made")
    assert heard.value == "It is a thing I made"  # the story is what she said
    assert heard.follow_up == "Which material is it?"


def test_no_second_follow_up(monkeypatch):
    monkeypatch.setattr(answers, "_extract", lambda s, t: {"value": t, "follow_up": "Again?"})
    assert answers.value_of("what", "a saree", follow_up_asked=True).follow_up is None


def test_silence_asks_again_once():
    assert answers.value_of("name", "  ").follow_up
    assert answers.value_of("name", "", follow_up_asked=True).follow_up is None


def test_short_field_is_extracted(monkeypatch):
    monkeypatch.setattr(
        answers, "_extract", lambda s, t: {"value": "Kanchipuram", "follow_up": None}
    )
    heard = answers.value_of("village", "I am from Kanchipuram, near Chennai")
    assert heard.value == "Kanchipuram" and heard.follow_up is None


def test_when_no_model_answers_she_keeps_what_she_said(monkeypatch):
    def down(*a, **k):
        raise ProviderUnavailableError("down")

    monkeypatch.setattr(answers, "_extract", down)
    assert answers.value_of("craft", "silk weaving").value == "silk weaving"
    assert answers.value_of("hours_of_work", "a long time").value is None


def test_kit_answers_keep_known_non_empty_fields():
    got = _parse_answers('{"what": " a silk saree ", "how": "", "price": "500", "special": "zari"}')
    assert got == {"what": "a silk saree", "special": "zari"}
    assert _parse_answers(None) == {}
    with pytest.raises(HTTPException):
        _parse_answers("not json")
