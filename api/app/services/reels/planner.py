"""Turn a template and a kit into a shot list with captions already written."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.core.errors import AppError
from app.services.reels.templates import AUDIO_MODES, TEMPLATES


class PlannedShot(BaseModel):
    key: str
    kind: str
    seconds: float
    prompt_hi: str
    prompt_en: str
    caption: str = ""


class ReelPlan(BaseModel):
    template: str
    title_hi: str
    title_en: str
    shots: list[PlannedShot]
    end_card: list[str] = Field(default_factory=list)
    audio_modes: list[str] = Field(default_factory=lambda: list(AUDIO_MODES))
    total_seconds: float


def build_plan(
    template: str,
    lines: list[str],
    maker_name: str | None,
    village: str | None,
    title: str | None,
    price: int | None,
) -> ReelPlan:
    if template not in TEMPLATES:
        raise AppError(f"Unknown reel template: {template}")
    spec = TEMPLATES[template]
    shots = []
    for i, shot in enumerate(spec["shots"]):
        caption = lines[i] if i < len(lines) else ""
        shots.append(PlannedShot(**shot.__dict__, caption=caption))
    end = [
        x
        for x in (
            maker_name,
            village,
            title,
            f"₹{price}" if price else None,
        )
        if x
    ]
    return ReelPlan(
        template=template,
        title_hi=spec["title_hi"],
        title_en=spec["title_en"],
        shots=shots,
        end_card=end[:4],
        total_seconds=round(sum(s.seconds for s in shots) + 3.0, 1),
    )
