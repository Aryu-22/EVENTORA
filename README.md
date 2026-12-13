# Eventora – Event Ticket Booking System

> **Current Status:** Complete full-stack implementation with JWT-protected Event & Booking APIs, PostgreSQL transactional seat locking, React + Tailwind CSS v4 SPA, **190 passing backend `pytest` tests (96% coverage)**, and **35 passing frontend `Vitest` tests**.
>
> **Live Deployment (Vercel Services + Neon Postgres):** https://eventora-five-beryl.vercel.app (Swagger Docs: https://eventora-five-beryl.vercel.app/api/docs/)

## Project Description

Eventora is a full-stack Event Ticket Booking System built with a separated Django REST Framework backend and React (Vite) frontend, backed by PostgreSQL. It supports JWT-based user registration and login, protected upcoming event discovery, search and filtering, concurrency-safe ticket booking and cancellation, and an administrative dashboard for event CRUD and seat capacity management.

## Technology Stack

### Backend
- **Language & Framework:** Python, Django 5, Django REST Framework
- **Database:** PostgreSQL (`psycopg2-binary`)
- **Authentication:** `djangorestframework-simplejwt` (JWT)
- **CORS:** `django-cors-headers`
- **API Documentation:** `drf-spectacular` (OpenAPI 3 / Swagger UI / ReDoc)
- **Testing:** `pytest`, `pytest-django`, `pytest-cov`

### Frontend
- **Library & Build Tool:** React 19, Vite (JavaScript)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Routing:** React Router DOM
- **HTTP Client:** Axios
- **UI Utilities:** Lucide React, React Hot Toast
- **Testing:** Vitest, React Testing Library, `@testing-library/jest-dom`

## Folder Structure

```text
eventora/
├── backend/
│   ├── config/
│   │   ├── settings/
│   │   │   ├── __init__.py
│   │   │   ├── base.py
│   │   │   ├── development.py
│   │   │   ├── production.py
│   │   │   └── test.py
│   │   ├── __init__.py
│   │   ├── asgi.py
│   │   ├── urls.py
│   │   └── wsgi.py
│   ├── apps/
│   │   ├── __init__.py
│   │   ├── accounts/
│   │   ├── events/
│   │   └── bookings/
│   ├── tests/
│   │   ├── __init__.py
│   │   ├── conftest.py
│   │   ├── test_config.py
│   │   └── test_relationships.py
│   ├── conftest.py
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── .env.example
│   └── manage.py
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── tests/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── vitest.config.js
├── docs/
│   └── test-report.txt
├── prompts/
│   └── README.md
├── screenshots/
├── README.md
└── .gitignore
```

## Prerequisites

Ensure the following tools are installed locally:
- **Python** 3.11+ (with `pip` and `venv`)
- **Node.js** 20+ (with `npm`)
- **PostgreSQL** 15+
- **Git**

## Setup Instructions

### 1. PostgreSQL Database Setup

Open the PostgreSQL shell (`psql`) as a superuser (for example, `postgres`):

```bash
psql -U postgres
```

Create a dedicated database and user (replace the password with a strong local password):

```sql
CREATE DATABASE eventora_db;
CREATE USER eventora_user WITH PASSWORD 'your_strong_local_password';
ALTER ROLE eventora_user SET client_encoding TO 'utf8';
ALTER ROLE eventora_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE eventora_user SET timezone TO 'Asia/Kolkata';
GRANT ALL PRIVILEGES ON DATABASE eventora_db TO eventora_user;
\c eventora_db
GRANT ALL ON SCHEMA public TO eventora_user;
\q
```

### 2. Backend Setup (`eventora/backend/`)

```bash
# 1. Navigate to the backend directory
cd eventora/backend

# 2. Create and activate a virtual environment
python3 -m venv venv
# macOS / Linux:
source venv/bin/activate
# Windows (PowerShell):
# .\venv\Scripts\Activate.ps1

# 3. Install Python dependencies
pip install -r requirements.txt

# 4. Create your local environment file from the template
cp .env.example .env
```

Update `backend/.env` with your local `SECRET_KEY` and PostgreSQL credentials (`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`). You can generate a secure Django secret key with:

```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Verify the PostgreSQL connection and apply Django's initial built-in migrations:

```bash
python manage.py check --database default
python manage.py migrate
```

Start the Django development server:

```bash
python manage.py runserver
```

Once running:
- Swagger UI: `http://localhost:8000/api/docs/`
- ReDoc: `http://localhost:8000/api/redoc/`
- OpenAPI Schema: `http://localhost:8000/api/schema/`

Run backend tests:

```bash
pytest
```

### 3. Frontend Setup (`eventora/frontend/`)

```bash
# 1. Navigate to the frontend directory
cd eventora/frontend

# 2. Install Node.js dependencies
npm install

# 3. Create your local environment file from the template
cp .env.example .env

# 4. Start the Vite development server
npm run dev
```

Once running, the frontend is available at `http://localhost:5173`.

Run frontend tests and production build check:

```bash
npm test
npm run build
```

## API Reference

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/` & `/api/health/` | Public | Liveness and API status response |
| `POST` | `/api/auth/register/` | Public | Register a new `USER` account |
| `POST` | `/api/auth/login/` | Public | Email/password login returning JWT access & refresh tokens |
| `POST` | `/api/auth/refresh/` | Public | Rotate refresh token and issue new access token |
| `POST` | `/api/auth/logout/` | Authenticated | Blacklist caller's refresh token |
| `GET` | `/api/auth/me/` | Authenticated | Return current authenticated user profile |
| `GET` | `/api/events/` | Authenticated | List upcoming events (paginated, sortable) |
| `GET` | `/api/events/search/` | Authenticated | Search & filter upcoming events (`search`, `category`, `start_date`, `end_date`, `min_price`, `max_price`) |
| `GET` | `/api/events/<id>/` | Authenticated | Retrieve single event details |
| `POST` | `/api/events/` | Admin only | Create a new event (`available_seats` initialized to `total_seats`) |
| `PUT` / `PATCH` | `/api/events/<id>/` | Admin only | Update event details (guards confirmed seat capacity) |
| `DELETE` | `/api/events/<id>/` | Admin only | Delete event (`409 Conflict` if bookings exist) |
| `POST` | `/api/events/<id>/add-seats/` | Admin only | Atomically add seats (`{"seats": 50}`) |
| `POST` | `/api/events/<id>/book/` | Authenticated | Book tickets atomically (`{"tickets": 2}`) |
| `GET` | `/api/bookings/me/` | Authenticated | List logged-in user's bookings (supports `status` & `ordering`) |
| `POST` | `/api/bookings/` & `GET` | Authenticated | Alias endpoints for booking creation and listing own bookings |
| `GET` | `/api/bookings/<id>/` | Owner only | Retrieve a specific booking belonging to the caller |
| `POST` | `/api/bookings/<id>/cancel/` | Owner only | Cancel confirmed booking before event start and restore seats |

## Business Rules & Security Controls

- **Unique Event Codes:** Case-insensitive unique constraint (`unique_event_code_ci`) rejects duplicate `event_code` on create and update with clear validation errors.
- **Strict Ticket Validation:** Ticket quantity must be a positive whole integer (`>= 1`) and `<= available_seats`; invalid requests are rejected without modifying seat counts.
- **No Past Event Bookings:** Events whose `event_datetime` has already passed cannot be booked and are excluded from upcoming lists.
- **Immutable Booking Snapshot:** Every booking records `user`, `event`, `tickets`, `ticket_price_at_booking`, server-computed `total_price`, `booking_date`, and `status` (`CONFIRMED` / `CANCELLED`).
- **Concurrency & Atomic Cancellation:** Booking creation and cancellation lock rows via `SELECT ... FOR UPDATE` inside `transaction.atomic()` to prevent overselling or double seat restoration; only the owner can cancel before event start.
- **JWT & Role Separation:** Short-lived JWT access tokens (15 min) + rotating blacklisted refresh tokens (7 days); `USER` registration blocks privilege escalation (`role`, `is_staff`, `is_superuser`); admin routes enforce `role == "ADMIN"`.

## Test Report

Full verbatim test and build logs are saved in [docs/test-report.txt](docs/test-report.txt).

### Backend (`pytest --cov=apps --cov=config --cov-report=term-missing`)
- **Result:** `190 passed` in `16.21s` (PostgreSQL test database, 0 failures, 0 warnings)
- **Overall Coverage:** `96%` (`2523` statements, `104` missed)
- **Suites covered:**
  - `apps/accounts/tests/` — registration, email/JWT login, token refresh/rotation/logout blacklisting, role permissions, user model constraints
  - `apps/events/tests/` — upcoming event listing, search & multi-filter validation, event detail, admin CRUD, 409 delete guard, atomic `add-seats`, model constraints
  - `apps/bookings/tests/` — booking creation & price snapshots, `POST /api/events/<id>/book/`, `GET /api/bookings/me/`, owner-only cancellation, PostgreSQL `select_for_update()` concurrency & rollback tests
  - `tests/` — settings, root/health status checks, & model relationship integrity tests

### Frontend (`npm test` / `npm run build`)
- **Vitest Result:** `6 passed (6)` test files, `35 passed (35)` tests
  - `src/tests/auth.test.jsx` (10 tests)
  - `src/tests/events.test.jsx` (5 tests)
  - `src/tests/booking.test.jsx` (5 tests)
  - `src/tests/myBookings.test.jsx` (5 tests)
  - `src/tests/admin.test.jsx` (5 tests)
  - `src/tests/tokenRefresh.test.js` (5 tests)
- **Production Build:** `vite build` succeeded cleanly in `3.75s` (`dist/` generated)

## Screenshots

### Login Page
![Login Page](screenshots/auth-login.png)

### Home Page & Upcoming Events
![Home Page Hero](screenshots/home-hero.png)
![Upcoming Events](screenshots/home-upcoming-events.png)

### Explore Events (Search & Filters)
![Explore Events](screenshots/events-explorer.png)

### Event Details & Ticket Booking
![Event Booking](screenshots/event-booking.png)

### My Bookings & Cancellation
![My Bookings](screenshots/my-bookings.png)

### Admin Dashboard & Event Management
![Admin Dashboard](screenshots/admin-dashboard.png)
![Admin Events](screenshots/admin-events.png)

## My AI Usage

This project was developed with assistance from **Google AI Studio (Gemini)**, **Google Antigravity (Gemini)**, **ChatGPT**, and **GitHub Copilot**, with all implementation decisions, business rules, and test results reviewed and verified locally.

- **Tools Used:**
  - **Google AI Studio (Gemini):** Guided Phases 1–8 architecture, PostgreSQL model design, TDD test suites across accounts/events/bookings, and the React + Tailwind SPA implementation.
  - **Google Antigravity (Gemini):** Local environment & PostgreSQL setup, `pytest` fixture & connection teardown fixes, strict PDF API/auth alignment (`/api/events/search/`, `/api/events/<id>/book/`, `/api/bookings/me/`, JWT protection on event endpoints), live screenshot capture, and test report generation.
  - **ChatGPT:** Early brainstorming, prompt/architecture refinement, and Q&A during development (shared links recorded in `prompts/session-links.txt`).
  - **GitHub Copilot:** Inline code completion, boilerplate generation for serializers/views/React components, and test case authoring support during development.
- **How AI Was Used:**
  - **TDD & Verification:** Helped author and expand `pytest` and `Vitest` test cases, catch fixture discovery (`backend/conftest.py`) and test connection pooling issues (`CONN_MAX_AGE = 0`), and verify concurrency/rollback safety against PostgreSQL.
  - **API & Frontend Alignment:** Assisted in aligning Django REST Framework endpoints and React service/route guards with the kata specification without breaking existing functionality.
  - **Documentation & Deliverables:** Generated structured API reference tables, verbatim test/coverage reports (`docs/test-report.txt`), and organized deliverable checklists.
- **Reflection:**
  - AI tools significantly accelerated boilerplate authoring, test expansion, and environment troubleshooting, while running real tests against PostgreSQL (`190` backend tests, `96%` coverage) and `Vitest` (`35` frontend tests) ensured every generated change was verified objectively rather than trusted blindly.
  - Raw AI session transcripts and share links are stored in [prompts/](prompts/) (`prompts/session-links.txt`, `prompts/2026-12-13-google-ai-studio-session.md`, and `prompts/2026-12-13-gemini-antigravity-session.jsonl`).

## Git Workflow & Submission

Verify secrets/build artifacts are excluded by `.gitignore`, commit changes with AI co-author trailers, and create/verify a submission bundle:

```powershell
git bundle create aryan-sahu.bundle --all
git bundle verify aryan-sahu.bundle
```
