import os
from fastapi import FastAPI, Depends, HTTPException, Response, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import select, func
from pathlib import Path

from .database import Base, engine, get_db
from .models import User, Organization, Membership, Client, ContentItem, Campaign
from .schemas import RegisterIn, LoginIn, ClientIn, ContentIn, ContentUpdate, CampaignIn, InviteIn
from .security import hash_password, verify_password, create_token, read_token, COOKIE_NAME
from .ai import generate_draft

Base.metadata.create_all(bind=engine)
app = FastAPI(title="Agency AI Studio API", version="2.0.0")

origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
app.add_middleware(
    CORSMiddleware, allow_origins=[x.strip() for x in origins if x.strip()],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"]
)

def current_user(request: Request, db: Session = Depends(get_db)):
    token = request.cookies.get(COOKIE_NAME)
    user_id = read_token(token) if token else None
    if not user_id:
        raise HTTPException(401, "Please log in.")
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(401, "Session is no longer valid.")
    return user

def current_membership(user: User = Depends(current_user), db: Session = Depends(get_db)):
    membership = db.scalar(select(Membership).where(Membership.user_id == user.id).order_by(Membership.id))
    if not membership:
        raise HTTPException(403, "You are not a member of an agency.")
    return membership

def require_admin(membership: Membership = Depends(current_membership)):
    if membership.role not in ("owner", "admin"):
        raise HTTPException(403, "Agency admin permission required.")
    return membership

def client_in_org(client_id: int, org_id: int, db: Session):
    client = db.scalar(select(Client).where(Client.id == client_id, Client.organization_id == org_id))
    if not client:
        raise HTTPException(404, "Client not found.")
    return client

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "agency-ai-studio"}

@app.post("/api/auth/register")
def register(payload: RegisterIn, response: Response, db: Session = Depends(get_db)):
    email = payload.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists.")
    user = User(email=email, full_name=payload.full_name, password_hash=hash_password(payload.password))
    org = Organization(name=payload.agency_name)
    db.add_all([user, org])
    db.flush()
    db.add(Membership(user_id=user.id, organization_id=org.id, role="owner"))
    db.commit()
    response.set_cookie(COOKIE_NAME, create_token(user.id), httponly=True, secure=os.getenv("COOKIE_SECURE", "false").lower() == "true", samesite="lax", max_age=86400)
    return {"id": user.id, "email": user.email, "full_name": user.full_name, "agency": org.name, "role": "owner"}

@app.post("/api/auth/login")
def login(payload: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Email or password is incorrect.")
    response.set_cookie(COOKIE_NAME, create_token(user.id), httponly=True, secure=os.getenv("COOKIE_SECURE", "false").lower() == "true", samesite="lax", max_age=86400)
    return {"id": user.id, "email": user.email, "full_name": user.full_name}

@app.post("/api/auth/logout")
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME)
    return {"ok": True}

@app.get("/api/auth/me")
def me(user: User = Depends(current_user), membership: Membership = Depends(current_membership)):
    return {"id": user.id, "email": user.email, "full_name": user.full_name,
            "agency": membership.organization.name, "role": membership.role}

@app.get("/api/team")
def team(membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    members = db.scalars(select(Membership).where(Membership.organization_id == membership.organization_id)).all()
    return [{"id": m.user.id, "email": m.user.email, "full_name": m.user.full_name, "role": m.role} for m in members]

@app.post("/api/team/invite")
def invite(payload: InviteIn, membership: Membership = Depends(require_admin), db: Session = Depends(get_db)):
    email = payload.email.lower()
    if payload.role not in ("admin", "member"):
        raise HTTPException(400, "Role must be admin or member.")
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        raise HTTPException(404, "This user must create an account first. Ask them to register, then invite them.")
    exists = db.scalar(select(Membership).where(Membership.organization_id == membership.organization_id, Membership.user_id == user.id))
    if exists:
        raise HTTPException(409, "This user is already on your team.")
    db.add(Membership(organization_id=membership.organization_id, user_id=user.id, role=payload.role))
    db.commit()
    return {"ok": True, "message": "Team member added."}

@app.get("/api/clients")
def list_clients(membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    items = db.scalars(select(Client).where(Client.organization_id == membership.organization_id).order_by(Client.name)).all()
    return [client_out(x) for x in items]

def client_out(x):
    return {"id": x.id, "name": x.name, "industry": x.industry, "audience": x.audience,
            "tone": x.tone, "platforms": [p for p in x.platforms.split(",") if p],
            "products": x.products, "restrictions": x.restrictions}

@app.post("/api/clients")
def create_client(payload: ClientIn, membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    x = Client(organization_id=membership.organization_id, name=payload.name.strip(), industry=payload.industry,
               audience=payload.audience, tone=payload.tone, platforms=",".join(payload.platforms),
               products=payload.products, restrictions=payload.restrictions)
    db.add(x); db.commit(); db.refresh(x)
    return client_out(x)

@app.delete("/api/clients/{client_id}")
def delete_client(client_id: int, membership: Membership = Depends(require_admin), db: Session = Depends(get_db)):
    x = client_in_org(client_id, membership.organization_id, db)
    db.delete(x); db.commit()
    return {"ok": True}

@app.get("/api/content")
def list_content(membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    items = db.scalars(select(ContentItem).where(ContentItem.organization_id == membership.organization_id).order_by(ContentItem.publish_date, ContentItem.id.desc())).all()
    return [{"id": x.id, "client_id": x.client_id, "client_name": x.client.name, "title": x.title,
             "platform": x.platform, "format": x.format, "publish_date": x.publish_date,
             "hook": x.hook, "caption": x.caption, "script": x.script, "status": x.status,
             "assigned_to": x.assigned_to} for x in items]

@app.post("/api/content")
def create_content(payload: ContentIn, membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    client_in_org(payload.client_id, membership.organization_id, db)
    x = ContentItem(organization_id=membership.organization_id, **payload.model_dump())
    db.add(x); db.commit(); db.refresh(x)
    return {"id": x.id, "title": x.title, "status": x.status}

@app.patch("/api/content/{item_id}")
def update_content(item_id: int, payload: ContentUpdate, membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    x = db.scalar(select(ContentItem).where(ContentItem.id == item_id, ContentItem.organization_id == membership.organization_id))
    if not x: raise HTTPException(404, "Content item not found.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(x, key, value)
    db.commit()
    return {"ok": True}

@app.delete("/api/content/{item_id}")
def delete_content(item_id: int, membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    x = db.scalar(select(ContentItem).where(ContentItem.id == item_id, ContentItem.organization_id == membership.organization_id))
    if not x: raise HTTPException(404, "Content item not found.")
    db.delete(x); db.commit()
    return {"ok": True}

@app.get("/api/campaigns")
def list_campaigns(membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    items = db.scalars(select(Campaign).where(Campaign.organization_id == membership.organization_id).order_by(Campaign.id.desc())).all()
    return [{"id": x.id, "client_id": x.client_id, "client_name": db.get(Client, x.client_id).name,
             "name": x.name, "objective": x.objective, "start_date": x.start_date,
             "end_date": x.end_date, "status": x.status} for x in items]

@app.post("/api/campaigns")
def create_campaign(payload: CampaignIn, membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    client_in_org(payload.client_id, membership.organization_id, db)
    x = Campaign(organization_id=membership.organization_id, **payload.model_dump())
    db.add(x); db.commit(); db.refresh(x)
    return {"id": x.id, "name": x.name}

@app.post("/api/ai/generate")
def ai_generate(payload: dict, membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    client_id = int(payload.get("client_id", 0))
    client = client_in_org(client_id, membership.organization_id, db)
    kind = str(payload.get("kind", "Caption"))
    topic = str(payload.get("topic", "")).strip()
    if not topic: raise HTTPException(400, "Topic is required.")
    if kind not in ("Content Ideas", "Reel Script", "Caption", "Content Calendar", "Campaign Plan"):
        raise HTTPException(400, "Unsupported content type.")
    brief = {"name": client.name, "industry": client.industry, "audience": client.audience,
             "tone": client.tone, "platforms": client.platforms, "products": client.products,
             "restrictions": client.restrictions}
    try:
        result = generate_draft(kind, brief, topic, str(payload.get("platform", "Instagram")),
                                str(payload.get("language", "Hinglish")), str(payload.get("objective", "Awareness")),
                                str(payload.get("duration", "")))
        return {"draft": result}
    except RuntimeError as exc:
        raise HTTPException(503, str(exc))

@app.get("/api/dashboard")
def dashboard(membership: Membership = Depends(current_membership), db: Session = Depends(get_db)):
    org_id = membership.organization_id
    return {
        "clients": db.scalar(select(func.count(Client.id)).where(Client.organization_id == org_id)) or 0,
        "content_items": db.scalar(select(func.count(ContentItem.id)).where(ContentItem.organization_id == org_id)) or 0,
        "needs_review": db.scalar(select(func.count(ContentItem.id)).where(ContentItem.organization_id == org_id, ContentItem.status == "Needs Review")) or 0,
        "campaigns": db.scalar(select(func.count(Campaign.id)).where(Campaign.organization_id == org_id)) or 0
    }

# Production deployment can serve the built React app from backend/static.
static_dir = Path(__file__).resolve().parents[2] / "web" / "dist"
if static_dir.exists():
    app.mount("/assets", StaticFiles(directory=static_dir / "assets"), name="assets")
    @app.get("/{full_path:path}")
    def frontend(full_path: str):
        candidate = static_dir / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(static_dir / "index.html")
