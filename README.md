# gig-system

Gig platform — Next.js frontend + Django REST backend.

```
apps/
  timeclock/   Next.js: employee clock in/out + /station page
  recruit/     Next.js: temporary-worker job application (port 3001)
  backoffice/  Next.js: HR and site-manager back office, desktop only (port 3002)
  storybook/   Storybook for all frontend screens and shared UI
  api/         Django + Django REST Framework
packages/
  ui/          Shared React components + Tailwind v4 / daisyUI 5 theme ("gig")
docs/requirements/   Requirements per app and module
```

Frontend apps are npm workspaces; run `npm install` once at the repo root.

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
python manage.py load_address              # sample provinces, districts and subdistricts
python manage.py loaddata sample_sites    # sample sites that are hiring
python manage.py runserver
```

Timeclock (http://localhost:3000) and Storybook (http://localhost:6006), from the repo root:

```bash
npm install
npm run dev:timeclock
npm run dev:recruit
npm run dev:backoffice
npm run storybook
```

The recruit `/register` page loads sites and addresses from the API and sends applications to it, so run the API too. It calls `http://localhost:8000`; set `NEXT_PUBLIC_API_URL` to use another address.

## Tests

```bash
cd apps/api && pytest
```
