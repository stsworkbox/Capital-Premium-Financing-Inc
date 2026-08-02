# Capital Premium Financing Inc. — Setup Guide

## Project Structure

```
Capital premium finance inc/
├── frontend/          # React 19 + Vite + TypeScript + Tailwind CSS
└── backend/           # FastAPI + PostgreSQL + SQLAlchemy + JWT
```

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 18+ |
| Python | 3.11+ |
| PostgreSQL | 14+ |

---

## Backend Setup

### 1. Create & activate a virtual environment
```bash
cd backend
python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS/Linux
source .venv/bin/activate
```

### 2. Install dependencies
```bash
pip install -r requirements.txt
```

### 3. Configure environment
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

Key variables:
```env
SECRET_KEY=<generate a 64-char random string>
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/capital_premium_db
FRONTEND_URL=http://localhost:3000
```

Generate a secure SECRET_KEY:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

### 4. Create the database
```sql
-- In psql or pgAdmin:
CREATE DATABASE capital_premium_db;
```

### 5. Run database migrations
```bash
alembic upgrade head
```

### 6. Start the backend server
```bash
uvicorn app.main:app --reload --port 8000
```

API is available at: http://localhost:8000  
Interactive docs: http://localhost:8000/docs  
Health check: http://localhost:8000/health

---

## Frontend Setup

### 1. Install dependencies
```bash
cd frontend
npm install
```

### 2. Environment (already configured)
`frontend/.env` is pre-configured for local development:
```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

### 3. Start the development server
```bash
npm run dev
```

Frontend is available at: http://localhost:3000

---

## API Endpoints — Authentication

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/v1/auth/register` | Create account | No |
| POST | `/api/v1/auth/login` | Login (JSON) | No |
| POST | `/api/v1/auth/refresh` | Rotate tokens | No |
| POST | `/api/v1/auth/logout` | Invalidate session | Yes |
| GET | `/api/v1/auth/me` | Get profile | Yes |
| PUT | `/api/v1/auth/me` | Update profile | Yes |
| POST | `/api/v1/auth/change-password` | Change password | Yes |
| POST | `/api/v1/auth/forgot-password` | Send reset email | No |
| POST | `/api/v1/auth/reset-password` | Reset password | No |

### Example: Register
```bash
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "first_name": "John",
    "last_name": "Doe",
    "password": "SecurePass1",
    "confirm_password": "SecurePass1"
  }'
```

### Example: Login
```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "john@example.com", "password": "SecurePass1"}'
```

### Example: Get profile (authenticated)
```bash
curl http://localhost:8000/api/v1/auth/me \
  -H "Authorization: Bearer <your_access_token>"
```

---

## How Frontend Connects to Backend

1. **Axios instance** (`frontend/src/lib/axios.ts`):
   - Base URL: `VITE_API_BASE_URL` from `.env`
   - Automatically attaches `Authorization: Bearer <token>` from `localStorage`
   - Auto-refreshes expired access tokens using the refresh token
   - Redirects to `/auth/login` on 401 if no refresh token

2. **Auth Context** (`frontend/src/context/AuthContext.tsx`):
   - Wraps the entire app
   - Persists `access_token` and `refresh_token` in `localStorage`
   - Exposes `login()`, `register()`, `logout()`, `refreshUser()`, `isAuthenticated`

3. **Protected Routes** (`frontend/src/components/layout/ProtectedRoute.tsx`):
   - Redirects unauthenticated users to `/auth/login`
   - Passes the original destination in `location.state.from` for post-login redirect

4. **Guest Routes** (`frontend/src/components/layout/GuestRoute.tsx`):
   - Redirects authenticated users away from `/auth/*` pages to `/dashboard`

---

## Password Reset Flow

1. User submits email on `/auth/forgot-password`
2. Frontend POST → `/api/v1/auth/forgot-password`
3. Backend creates a signed JWT reset token (30 min expiry)
4. Backend emails reset link: `{FRONTEND_URL}/auth/reset-password?token=<jwt>`
5. User clicks link → `/auth/reset-password?token=...`
6. Frontend extracts token from URL, POST → `/api/v1/auth/reset-password`
7. Backend validates JWT, updates password, invalidates all sessions

> **Dev mode**: When `MAIL_SERVER` is empty, reset links are logged to the console instead of emailed.

---

## Running Both Servers

Open two terminals:

```bash
# Terminal 1 — Backend
cd backend
.venv\Scripts\activate    # Windows
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend
npm run dev
```

Visit http://localhost:3000
