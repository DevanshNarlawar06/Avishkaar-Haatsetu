from pydantic import BaseModel, Field, field_validator

from app.models.artisan import Role


class OtpRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=15)


class OtpVerify(BaseModel):
    phone: str = Field(min_length=10, max_length=15)
    code: str = Field(min_length=4, max_length=8)
    # Set by a client that only serves one role (the console sends "officer").
    # The sign-in is refused, and no account is created, unless the number
    # already belongs to that role.
    require_role: Role | None = None


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Role
    user_id: str
    name: str
    # False for a new artisan: the app walks her through onboarding first.
    onboarded: bool = True


class FirebaseSignIn(BaseModel):
    """What the app sends after Firebase has authenticated someone.

    `role` is only honoured the first time. Someone who signed up as a buyer
    cannot become a seller by sending a different value on their next sign in,
    because that would walk straight around identity verification.
    """

    id_token: str = Field(min_length=20)
    role: Role = Role.BUYER
    name: str = ""

    @field_validator("role")
    @classmethod
    def _self_sign_up_roles(cls, role: Role) -> Role:
        # Anyone can sign themselves up to buy or to sell. Officers are created
        # by an administrator (scripts/create_officer.py), and helpers are linked
        # by the artisan, so neither role can be claimed here.
        if role not in (Role.ARTISAN, Role.BUYER):
            raise ValueError("Only artisan or buyer accounts can be created here")
        return role

    # False when the app is silently restoring a session on launch rather than
    # someone actively signing up. Without this, a restored Firebase session
    # creates an account before the person has chosen whether they are here to
    # buy or to sell, and role is fixed at creation.
    create: bool = True
