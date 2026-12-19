"""Turning rows into response shapes. Kept in one place so the artisan, helper
and public endpoints describe the same object the same way."""

from __future__ import annotations

from sqlmodel import Session, col, select

from app.core.config import settings
from app.models.artisan import ArtisanProfile, User, is_onboarded
from app.models.marketing import Job, MarketingKit, Post
from app.models.passport import CraftPassport
from app.models.product import Product, ProductImage
from app.schemas.marketing import (
    JobOut,
    KitOut,
    PostOut,
    ProductBrief,
    ProfileOut,
    PublicProduct,
)
from app.services.marketing.kits import studio_state
from app.services.marketing.posts import tracked_url
from app.services.pricing.floor import compute_floor


def job_out(job: Job) -> JobOut:
    return JobOut(
        id=job.id,
        kind=job.kind,
        status=job.status,
        steps=job.steps,
        result_ref=job.result_ref,
        error=job.error,
        updated_at=job.updated_at,
    )


def product_brief(product: Product) -> ProductBrief:
    return ProductBrief(
        id=product.id,
        title_en=product.title_en,
        title_hi=product.title_hi,
        description_en=product.description_en,
        description_hi=product.description_hi,
        category=product.category,
        material=product.material,
        technique=product.technique,
        hours_of_work=product.hours_of_work,
        material_cost=product.material_cost,
        price=product.price,
        price_floor=product.price_floor,
        price_p10=product.price_p10,
        price_p50=product.price_p50,
        price_p90=product.price_p90,
        status=product.status,
    )


def kit_out(session: Session, kit: MarketingKit) -> KitOut:
    product = session.get(Product, kit.product_id) if kit.product_id else None
    has_passport = bool(
        product
        and session.exec(
            select(CraftPassport.id).where(CraftPassport.product_id == product.id)
        ).first()
    )
    return KitOut(
        id=kit.id,
        client_id=kit.client_id,
        status=kit.status,
        version=kit.version,
        job_id=kit.job_id,
        language=kit.language,
        audio_url=kit.audio_url,
        image_urls=kit.image_urls or [],
        post_image_url=kit.post_image_url,
        reel_url=kit.reel_url,
        transcript=kit.transcript,
        story_en=kit.story_en,
        story_hi=kit.story_hi,
        story_local=kit.story_local,
        captions=kit.captions or {},
        reel_spec=kit.reel_spec or {},
        prompts_covered=kit.prompts_covered or [],
        product=product_brief(product) if product else None,
        has_passport=has_passport,
        studio=studio_state(session, kit),
        created_at=kit.created_at,
        updated_at=kit.updated_at,
    )


def post_out(post: Post) -> PostOut:
    return PostOut(
        id=post.id,
        kit_id=post.kit_id,
        channel=post.channel,
        state=post.state,
        caption=post.caption,
        short_code=post.short_code,
        link=tracked_url(post),
        scheduled_for=post.scheduled_for,
        published_at=post.published_at,
        share_payload=post.share_payload,
        error=post.error,
        created_by=post.created_by,
        approved_by=post.approved_by,
        created_at=post.created_at,
    )


def get_profile(session: Session, user_id) -> ArtisanProfile | None:
    return session.exec(select(ArtisanProfile).where(ArtisanProfile.user_id == user_id)).first()


def profile_out(session: Session, user: User) -> ProfileOut:
    profile = get_profile(session, user.id)
    slug = profile.slug if profile else None
    return ProfileOut(
        user_id=user.id,
        name=user.name,
        name_local=user.name_local,
        spoken_language=user.spoken_language,
        phone=user.phone,
        preferred_language=user.preferred_language,
        slug=slug,
        village=profile.village if profile else None,
        district=profile.district if profile else None,
        state_code=profile.state_code if profile else None,
        craft=profile.craft if profile else None,
        years_experience=profile.years_experience if profile else None,
        story_en=profile.story_en if profile else None,
        story_hi=profile.story_hi if profile else None,
        story_local=profile.story_local if profile else None,
        languages=(profile.languages or []) if profile else [],
        wage_per_hour=profile.wage_per_hour if profile else None,
        is_verified=bool(profile and profile.is_verified),
        page_url=f"{settings.PUBLIC_WEB_URL.rstrip('/')}/m/{slug}" if slug else None,
        onboarded=is_onboarded(user),
        avatar_url=profile.profile_image_path if profile else None,
    )


def wage_share(session: Session, product: Product) -> int | None:
    if product.hours_of_work is None:
        return None
    profile = get_profile(session, product.artisan_id)
    floor = compute_floor(
        product.material_cost or 0,
        product.hours_of_work,
        profile.wage_per_hour if profile else None,
    )
    return floor.labour_cost


def public_product(session: Session, product: Product) -> PublicProduct:
    images = session.exec(
        select(ProductImage)
        .where(ProductImage.product_id == product.id)
        .order_by(col(ProductImage.position))
    ).all()
    urls = [img.enhanced_url or img.original_url for img in images]
    kit = session.exec(
        select(MarketingKit)
        .where(MarketingKit.product_id == product.id)
        .order_by(col(MarketingKit.updated_at).desc())
    ).first()
    has_passport = bool(
        session.exec(select(CraftPassport.id).where(CraftPassport.product_id == product.id)).first()
    )
    return PublicProduct(
        id=product.id,
        title_en=product.title_en,
        title_hi=product.title_hi,
        description_en=product.description_en,
        description_hi=product.description_hi,
        category=product.category,
        material=product.material,
        hours_of_work=product.hours_of_work,
        price=product.price,
        image_url=urls[0] if urls else (kit.post_image_url if kit else None),
        images=urls,
        reel_url=kit.reel_url if kit else None,
        story=(kit.story_en or kit.story_hi) if kit else None,
        has_passport=has_passport,
        wage_share=wage_share(session, product),
    )
