# gig-system

A system for hiring and running temporary staff: people apply on a website, HR and site managers handle them in a back office, and staff clock in and out on their phones.

```
apps/
  timeclock/   Next.js: staff clock in/out on their phones, plus the /station page for the computer at each site (port 3000)
  recruit/     Next.js: job application for temporary staff (port 3001)
  backoffice/  Next.js: HR and site-manager back office, desktop only (port 3002)
  storybook/   Storybook for every screen and the shared UI (port 6006)
  api/         Django + Django REST Framework (port 8000)
packages/
  ui/          Shared React components + Tailwind v4 / daisyUI 5 theme ("gig")
docs/requirements/   Requirements per app and module (in Thai)
```

## Requirements

- Node.js 24 (what CI uses) and npm
- Python 3.12 or newer

## Setup

Install the frontend packages once, at the repo root:

```bash
npm install
```

Enable the commit message hook (format: `{feat|fix|chore}({module}): {content}`, see CLAUDE.md):

```bash
git config core.hooksPath .githooks
```

Set up the API. It uses SQLite (`apps/api/db.sqlite3`), so there is no database server to run:

```bash
cd apps/api
python -m venv .venv
```

Activate the virtual environment, for your shell:

| Shell | Command |
|---|---|
| PowerShell | `.venv\Scripts\Activate.ps1` |
| Git Bash | `source .venv/Scripts/activate` |
| macOS / Linux | `source .venv/bin/activate` |

If PowerShell says running scripts is disabled, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.

Then, still in `apps/api` with the environment active:

```bash
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env                    # works as-is for local development
python manage.py migrate
python manage.py load_address           # every province, district and subdistrict in Thailand
python manage.py loaddata sample_sites  # sample sites that are hiring
```

## Run

Each command keeps running, so give each one its own terminal.

| What | Command | Address |
|---|---|---|
| API | `python manage.py runserver` in `apps/api`, environment active | http://localhost:8000 |
| Timeclock | `npm run dev:timeclock` | http://localhost:3000 |
| Recruit | `npm run dev:recruit` | http://localhost:3001/register |
| Backoffice | `npm run dev:backoffice` | http://localhost:3002 |
| Storybook | `npm run storybook` | http://localhost:6006 |

The npm commands run from the repo root. Recruit needs the API running: it loads sites and addresses from it and sends applications to it. It calls `http://localhost:8000`; to use another address, set `NEXT_PUBLIC_API_URL` in `apps/recruit/.env.local`.

## Try it

- **Recruit:** fill in the 3 steps and send. You get an application number such as `RC-2569-00001`. Sending again from the same phone number shows that an application is already waiting for review.
- **Timeclock:** sign in with any 10-digit phone number and any 6-digit PIN. PIN `000000` shows the wrong-PIN message.
- **Timeclock station** (`/station`): register the computer with any 8-character code; a code ending in `Y` shows as wrong. On the keypad page, staff codes `0142`, `0157` and `0163` work.
- **Backoffice:** the sign-in page lists demo accounts for each role. Click one to fill in its email; any password works.

Applications sent from recruit can be seen in Django admin at http://localhost:8000/admin/ after `python manage.py createsuperuser`. The backoffice applicant pages still show sample data.

## Tests and checks

API tests, in `apps/api` with the environment active:

```bash
pytest
```

Frontend lint and builds, from the repo root:

```bash
npm run lint
npm run build:timeclock
npm run build:recruit
npm run build:backoffice
npm run build-storybook
```

CI runs all of these on every push to `main` and `develop` and on every pull request.

## Address data

`apps/api/recruitment/fixtures/thai_address.json` is built from [kongvut/thai-province-data](https://github.com/kongvut/thai-province-data) (MIT), which uses data from the Department of Provincial Administration and Thailand Post. Its license is in `THAI_ADDRESS_LICENSE.txt` next to it. To update it, see `apps/api/scripts/build_thai_address.py`.
