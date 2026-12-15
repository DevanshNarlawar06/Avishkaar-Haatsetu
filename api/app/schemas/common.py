from pydantic import BaseModel


class Page[T](BaseModel):
    items: list[T]
    total: int
    limit: int
    offset: int


class Message(BaseModel):
    message: str


class Health(BaseModel):
    status: str
    environment: str
    database: str
    listing_provider: str
    price_model: str
    # Optional so older clients keep parsing. Read by the web app's /status page.
    ai_mode: str | None = None
    ffmpeg: str | None = None
    voice: str | None = None
