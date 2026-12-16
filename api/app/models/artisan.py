"""Artisans, buyers and ministry officers. One table, separated by role."""

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import JSON, String
from sqlmodel import Field, SQLModel

from app.models.base import new_id, utcnow


class Role(StrEnum):
    ARTISAN = "artisan"
    BUYER = "buyer"
    OFFICER = "officer"
    # Family member or Sathi who prepares posts for an artisan. Can draft,
    # never approve. See models/marketing.py HelperLink.
    HELPER = "helper"


class Scheme(StrEnum):
    """MoSJE categories. Drives the ministry dashboard breakdown."""

    SC = "scheduled_caste"
    OBC = "backward_classes"
    DNT = "denotified_nomadic"
    PWD = "persons_with_disabilities"
    SENIOR = "senior_citizen"
    NONE = "none"


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: uuid.UUID = Field(default_factory=new_id, primary_key=True)
    # Nullable now: a Google sign in has an email and no phone number.
    phone: str | None = Field(default=None, index=True, unique=True, max_length=20)
    email: str | None = Field(default=None, index=True, max_length=320)

    # The join between Firebase, which says who someone is, and Postgres, which
    # stays the source of truth for what they are inside the product.
    firebase_uid: str | None = Field(default=None, index=True, unique=True, max_length=128)
    name: str = Field(max_length=120)
    # Her name in her own script ("देवांश"), shown to her. `name` stays the
    # English form ("Devansh"), used everywhere else.
    name_local: str | None = Field(default=None, max_length=120)
    # The language she speaks to the app in, as heard (may differ from the
    # language of her screen).
    spoken_language: str | None = Field(default=None, max_length=8)
    role: Role = Field(default=Role.ARTISAN, index=True, sa_type=String)
    password_hash: str | None = Field(default=None)
    preferred_language: str = Field(default="hi", max_length=8)
    is_active: bool = Field(default=True)
    # Set when she finishes onboarding (language, who she is, her story).
    # Until then the app opens onboarding instead of the studio.
    onboarded_at: datetime | None = Field(default=None)

    created_at: datetime = Field(default_factory=utcnow, nullable=False)
    updated_at: datetime = Field(default_factory=utcnow, nullable=False)


def is_onboarded(user: "User") -> bool:
    """Onboarding is for artisans. Someone who signed up before it existed and
    already set her name counts as done, so she is not walked through it again."""
    return user.role != Role.ARTISAN or user.onboarded_at is not None or user.name != "New artisan"


class ArtisanProfile(SQLModel, table=True):
    """Everything that only makes sense for a seller."""

    __tablename__ = "artisan_profiles"

    id: uuid.UUID = Field(default_factory=new_id, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True, unique=True)

    state_code: str = Field(max_length=4, index=True)
    district: str | None = Field(default=None, max_length=80)
    cluster: str | None = Field(default=None, max_length=80)
    craft: str | None = Field(default=None, max_length=80)

    # The link that makes a Craft Passport worth anything. Provenance is tied
    # to a scheme record rather than to a self declared shop name.
    scheme: Scheme = Field(default=Scheme.NONE, index=True, sa_type=String)
    beneficiary_id: str | None = Field(default=None, max_length=64, index=True)
    beneficiary_verified: bool = Field(default=False)

    # Baseline captured at intake, so income lift can be measured later.
    intake_monthly_income: int | None = Field(default=None)
    bio: str | None = Field(default=None)
    profile_image_path: str | None = Field(default=None)

    # Haath-Katha maker page. `slug` is the public address: /m/<slug>.
    slug: str | None = Field(default=None, max_length=80, index=True, unique=True)
    village: str | None = Field(default=None, max_length=80)
    years_experience: int | None = Field(default=None)
    story_en: str | None = Field(default=None)
    story_hi: str | None = Field(default=None)
    story_local: str | None = Field(default=None)
    gi_craft: bool = Field(default=False)
    languages: list = Field(default_factory=list, sa_type=JSON)
    # Her own hourly wage, if she sets one. Otherwise FAIR_WAGE_PER_HOUR.
    wage_per_hour: int | None = Field(default=None)

    # Identity / Artisan Verification
    is_verified: bool = Field(default=False, index=True)
    verification_document_url: str | None = Field(default=None)

    created_at: datetime = Field(default_factory=utcnow, nullable=False)
    updated_at: datetime = Field(default_factory=utcnow, nullable=False)
