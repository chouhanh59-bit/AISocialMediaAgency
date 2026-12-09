# Agency AI Studio V2

A team-oriented social media agency workspace with a browser UI and an Electron desktop shell.

## Current V2 features
- Agency registration and sign-in
- Organization membership and basic owner/admin/member roles
- Client profiles with brand voice, audience, platforms, products and restrictions
- AI content drafts: reel scripts, captions, ideas, calendars and campaign plans
- Content planner with status updates
- Campaign creation
- Team member addition for users who have already registered
- PostgreSQL for shared hosted data; SQLite fallback for local development

## Architecture
- `backend/`: FastAPI API, SQLAlchemy models, authentication and Claude integration
- `web/`: React + TypeScript web interface
- `desktop/`: Electron desktop wrapper that loads the same hosted web app
- `deploy/`: Nginx reverse proxy configuration
- `docker-compose.yml`: PostgreSQL, API and web hosting services

## Run locally for development

### 1. Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Web frontend
In another terminal:
```bash
cd web
npm install
npm run dev
```
Open `http://localhost:5173`. Vite needs an API proxy for local development; create `web/.env.local` with:
```bash
VITE_API_URL=http://localhost:8000
```

### 3. Desktop shell
```bash
cd desktop
npm install
# Set APP_URL to the deployed website or local Vite URL
# Windows PowerShell:
$env:AGENCY_APP_URL="http://localhost:5173"
# macOS/Linux:
# export AGENCY_APP_URL=http://localhost:5173
npm start
```

## Enable AI generation
Set `ANTHROPIC_API_KEY` in the backend environment. Do not place it in React, Electron, GitHub, or a public `.env` file. Claude subscription plans and API billing are separate.

## Shared team deployment

Build the frontend:
```bash
cd web
npm install
npm run build
cd ..
```

Create `.env` from `.env.example`, set strong unique secrets, then run:
```bash
docker compose up --build -d
```
The sample deployment exposes the app at port 8080. Put it behind a real HTTPS reverse proxy before using it with a team. Set `COOKIE_SECURE=true` only when HTTPS is configured. Configure `AGENCY_APP_URL` for desktop clients to point to the deployed HTTPS website.

## Important MVP limitations
- The invite endpoint adds an existing registered user; email invitations and password reset are not implemented.
- Role enforcement is basic. Owner/admin can add team members and delete clients; regular members can work with shared agency records.
- No social network publishing, OAuth connection, automated analytics sync, audit log, or granular client-level permissions yet.
- Database schema creation currently uses SQLAlchemy `create_all`; add Alembic migrations before production changes.
- Add rate limiting, CSRF protection, email verification, backups, monitoring, and formal security review before production use.
- Desktop is a wrapper around the same hosted web app, not an offline-first local database client.

## Security checklist before real client data
- HTTPS only
- Strong `JWT_SECRET` and database password
- Secure cookie enabled
- Restrict CORS to your actual domain
- Back up PostgreSQL and test restores
- Never commit `.env`, API keys, or client secrets
- Use a separate test environment
