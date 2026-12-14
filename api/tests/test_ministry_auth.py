"""The ministry console is for officers only, and nobody can make themselves one."""

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine, select

import app.models  # noqa: F401 - registers every table
from app.core.security import create_access_token
from app.db.session import get_session
from app.main import app
from app.models.artisan import ArtisanProfile, Role, User
from app.schemas.auth import FirebaseSignIn

MINISTRY_GETS = [
    "/api/v1/ministry/overview",
    "/api/v1/ministry/by-scheme",
    "/api/v1/ministry/by-state",
    "/api/v1/ministry/verification/pending",
]


@pytest.fixture
def ctx():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    SQLModel.metadata.create_all(engine)

    def override():
        with Session(engine) as s:
            yield s

    app.dependency_overrides[get_session] = override
    with Session(engine) as s:
        officer = User(name="Officer", phone="+919999900000", role=Role.OFFICER)
        artisan = User(name="Meena", phone="+919800000001", role=Role.ARTISAN)
        s.add_all([officer, artisan])
        s.flush()
        s.add(ArtisanProfile(user_id=artisan.id, state_code="BR"))
        s.commit()
        ids = {"officer": str(officer.id), "artisan": str(artisan.id)}

    def auth(who):
        role = "officer" if who == "officer" else "artisan"
        return {"authorization": f"Bearer {create_access_token(ids[who], role)}"}

    yield {"client": TestClient(app), "engine": engine, "ids": ids, "auth": auth}
    app.dependency_overrides.pop(get_session, None)


@pytest.mark.parametrize("path", MINISTRY_GETS)
def test_ministry_needs_a_sign_in(ctx, path):
    assert ctx["client"].get(path).status_code == 401


@pytest.mark.parametrize("path", MINISTRY_GETS)
def test_ministry_refuses_artisans(ctx, path):
    assert ctx["client"].get(path, headers=ctx["auth"]("artisan")).status_code == 403


@pytest.mark.parametrize("path", MINISTRY_GETS)
def test_ministry_serves_officers(ctx, path):
    assert ctx["client"].get(path, headers=ctx["auth"]("officer")).status_code == 200


def test_only_an_officer_can_approve(ctx):
    path = f"/api/v1/ministry/verification/{ctx['ids']['artisan']}/approve"
    c = ctx["client"]
    assert c.post(path).status_code == 401
    assert c.post(path, headers=ctx["auth"]("artisan")).status_code == 403

    with Session(ctx["engine"]) as s:
        profile = s.exec(select(ArtisanProfile)).one()
        assert profile.is_verified is False

    assert c.post(path, headers=ctx["auth"]("officer")).status_code == 200


def test_otp_sign_in_keeps_the_officer_role(ctx):
    res = ctx["client"].post(
        "/api/v1/auth/otp/verify", json={"phone": "+919999900000", "code": "123456"}
    )
    assert res.status_code == 200
    assert res.json()["role"] == "officer"


def test_console_sign_in_refuses_non_officers_without_creating_them(ctx):
    c = ctx["client"]
    for phone in ("+919800000001", "+919822222222"):  # an artisan, and a stranger
        res = c.post(
            "/api/v1/auth/otp/verify",
            json={"phone": phone, "code": "123456", "require_role": "officer"},
        )
        assert res.status_code == 403
    with Session(ctx["engine"]) as s:
        assert s.exec(select(User).where(User.phone == "+919822222222")).first() is None
    ok = c.post(
        "/api/v1/auth/otp/verify",
        json={"phone": "+919999900000", "code": "123456", "require_role": "officer"},
    )
    assert ok.status_code == 200 and ok.json()["role"] == "officer"


def test_otp_sign_in_never_creates_an_officer(ctx):
    res = ctx["client"].post(
        "/api/v1/auth/otp/verify", json={"phone": "+919811111111", "code": "123456"}
    )
    assert res.json()["role"] == "artisan"


@pytest.mark.parametrize("role", ["officer", "helper"])
def test_firebase_sign_up_cannot_claim_a_staff_role(role):
    with pytest.raises(ValidationError):
        FirebaseSignIn(id_token="x" * 40, role=role)


@pytest.mark.parametrize("role", ["artisan", "buyer"])
def test_firebase_sign_up_allows_artisan_and_buyer(role):
    assert FirebaseSignIn(id_token="x" * 40, role=role).role == role
