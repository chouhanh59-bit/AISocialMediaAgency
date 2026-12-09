from datetime import date
from pydantic import BaseModel, EmailStr, Field

class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)
    agency_name: str = Field(min_length=2, max_length=160)

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class ClientIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    industry: str = ""
    audience: str = ""
    tone: str = ""
    platforms: list[str] = []
    products: str = ""
    restrictions: str = ""

class ContentIn(BaseModel):
    client_id: int
    title: str = Field(min_length=1, max_length=255)
    platform: str = "Instagram"
    format: str = "Reel"
    publish_date: date | None = None
    hook: str = ""
    caption: str = ""
    script: str = ""
    status: str = "Idea"
    assigned_to: int | None = None

class ContentUpdate(BaseModel):
    title: str | None = None
    platform: str | None = None
    format: str | None = None
    publish_date: date | None = None
    hook: str | None = None
    caption: str | None = None
    script: str | None = None
    status: str | None = None
    assigned_to: int | None = None

class CampaignIn(BaseModel):
    client_id: int
    name: str = Field(min_length=1, max_length=180)
    objective: str = ""
    start_date: date | None = None
    end_date: date | None = None
    status: str = "Planning"

class InviteIn(BaseModel):
    email: EmailStr
    role: str = "member"
