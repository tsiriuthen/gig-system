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
python manage.py seed_backoffice        # demo backoffice accounts, positions and hourly rates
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

The npm commands run from the repo root. Recruit and backoffice need the API running: recruit loads sites and addresses from it and sends applications to it, and backoffice signs in and works on applications through it. Both call `http://localhost:8000`; to use another address, set `NEXT_PUBLIC_API_URL` in the app's `.env.local`.

## Try it

- **Recruit:** fill in the 3 steps and send. You get an application number such as `RC-2569-00001`. Sending again from the same phone number shows that an application is already waiting for review.
- **Timeclock:** needs the API. Employees come from hiring in backoffice: when a site manager approves an applicant, the API prints the set-PIN email in its console with a link to `/activate?token=…` (the email body is base64; decode it to read the link). Setting the PIN signs the employee in; after that, sign in with their phone number and PIN. Clocking in and out, breaks and history use the API. Scanning uses the browser's own QR reader where there is one (Chrome on Android) and jsQR elsewhere (Safari on iPhone); the camera needs HTTPS or localhost. While developing, the scan page has a button that uses the QR `/station` is showing in another tab of the same browser. Offsite requests go to the site's managers and HR in backoffice → คำขอนอกสถานที่.
- **Timeclock station** (`/station`): needs the API. Make a setup code in backoffice → เครื่อง Station → เพิ่มเครื่อง (signed in as HR or admin), then enter it at `/station/setup`. The QR comes from the API, changes every 30 seconds and is drawn with the `qrcode` package. The keypad page takes the last 4 digits of an employee code and their PIN. The list under the QR shows who clocked in at this site, updated every 3 seconds.
- **Backoffice:** needs the API and `seed_backoffice`. The sign-in page lists the demo accounts for each role; click one to fill in its email and password. Sign-in, forgot password, applicants, employees, shifts, sites, offsite requests, time entries, stations, settings, payroll and reports use the API; the other pages still show sample data. Demo staff accounts use employee codes EMP-0001 to EMP-0003 and EMP-0005, so new employees skip those codes.

Open time entries that nobody clocks out of are closed 4 hours after the shift ends. The API does this whenever it reads them; in production also run `python manage.py close_overdue_entries` every 15 minutes, so backoffice sees them closed on time.

Applications sent from recruit show up in the backoffice under ใบสมัคร: HR sends one to a site, that site's manager approves it, and the API creates the employee. Emails, such as the PIN link sent on approval or the forgot-password link, are printed in the API's console. Django admin is at http://localhost:8000/admin/ after `python manage.py createsuperuser`.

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
