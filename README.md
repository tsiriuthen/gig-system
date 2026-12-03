# gig-system

Gig platform — Next.js frontend + Django REST backend.

```
apps/
  web/   Next.js (App Router, TypeScript, Tailwind v4 + daisyUI 5)
  api/   Django + Django REST Framework
```

## Setup

Enable the commit message hook (format: `{feat|fix|chore}({module}): {content}`, see CLAUDE.md):

```bash
git config core.hooksPath .githooks
```

## Run locally

Database (optional; the API falls back to SQLite when `DATABASE_URL` is unset):

```bash
docker compose up -d db
```

API (http://localhost:8000):

```bash
cd apps/api
python -m venv .venv
.venv/Scripts/activate        # Windows; use `source .venv/bin/activate` on macOS/Linux
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env          # then set SECRET_KEY
python manage.py migrate
python manage.py runserver
```

Web (http://localhost:3000):

```bash
cd apps/web
npm install
npm run dev
```

## Tests

```bash
cd apps/api && pytest
```
