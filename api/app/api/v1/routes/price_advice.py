"""The AI price suggestion for one piece.

The check starts by itself when a piece is added (services/marketing/kits.py) or
its costs change. GET reads the result. POST asks again, unless somebody's
piece of the same kind was checked this week. Neither changes her price: only
PATCH /kits/{id}, which she taps herself, does that.
"""

import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Query
from sqlmodel import Session

from app.api.deps import CurrentUser, SessionDep
from app.api.v1.routes.kits import owned_kit
from app.core.errors import AppError, ProviderUnavailableError
from app.models.marketing import MarketingKit
from app.models.product import Product
from app.schemas.marketing import PriceAdviceOut
from app.services.market_agents import research
from app.services.market_agents.advice import Findings, advise
from app.services.marketing.acting import resolve_artisan
from app.services.marketing.views import job_out

router = APIRouter(prefix="/kits", tags=["price advice"])

def _view(session: Session, kit: MarketingKit, product: Product | None) -> PriceAdviceOut:
    running = research.running(session, kit)
    out = PriceAdviceOut(
        available=research.is_available(), job=job_out(running) if running else None
    )
    if product is None or product.price_floor is None:
        return out
    row = research.latest(session, research.key_for(research.describe(product)))
    if row is None:
        return out
    findings = Findings.model_validate(row.findings)
    # Worked out on every read, so a change to her hours or costs shows at once.
    out.advice = advise(product.price_floor, findings)
    out.findings = findings
    out.compared_with = research.label(row.query)
    out.checked_at = research.as_utc(row.created_at)
    out.fresh = research.is_fresh(row)
    return out


@router.get("/{kit_id}/price-advice", response_model=PriceAdviceOut)
def get_price_advice(
    kit_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    artisan_id: Annotated[uuid.UUID | None, Query()] = None,
) -> PriceAdviceOut:
    artisan = resolve_artisan(session, user, artisan_id)
    kit = owned_kit(session, kit_id, artisan.id)
    return _view(session, kit, session.get(Product, kit.product_id) if kit.product_id else None)


@router.post("/{kit_id}/price-advice", response_model=PriceAdviceOut)
def ask_price_advice(
    kit_id: uuid.UUID,
    user: CurrentUser,
    session: SessionDep,
    background: BackgroundTasks,
    artisan_id: Annotated[uuid.UUID | None, Query()] = None,
) -> PriceAdviceOut:
    """Start a market check. Poll the job, then GET the advice."""
    artisan = resolve_artisan(session, user, artisan_id)
    kit = owned_kit(session, kit_id, artisan.id)
    product = session.get(Product, kit.product_id) if kit.product_id else None
    if product is None or product.price_floor is None:
        raise AppError("Add the hours and material cost first").as_http()

    view = _view(session, kit, product)
    if view.fresh or view.job:
        return view
    if not view.available:
        raise ProviderUnavailableError("The market check is not set up yet").as_http()
    job = research.queue(session, kit, product, user.id)
    if job is None:
        raise ProviderUnavailableError("No more market checks today. Try again tomorrow.").as_http()

    session.commit()
    background.add_task(research.run_research_job, job.id, research.describe(product))
    view.job = job_out(job)
    return view
