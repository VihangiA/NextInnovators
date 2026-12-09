# Local development

Use Docker Compose for the complete installation. To edit frontend/backend independently, keep one shared PostgreSQL service and use the same API contracts.

## PostgreSQL

Run PostgreSQL 16 or newer. Create an application database and a role with schema privileges. Set `DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE`. URL-encode reserved characters in manually supplied database credentials. The Docker configuration generates a hexadecimal database password so its URL requires no special escaping.

## Backend (Python 3.12+)

From `backend/`:

```powershell
py -3 -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements-test.txt
$env:DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/faculty_portal'
$env:SECRET_KEY='YOUR_RANDOM_SECRET_OF_AT_LEAST_32_CHARACTERS'
$env:ADMIN_PASSWORD='YOUR_INITIAL_ADMIN_PASSWORD_AT_LEAST_12_CHARACTERS'
$env:ADMIN_EMAIL='YOUR_ADMIN_EMAIL'
$env:PUBLIC_ORIGIN='http://localhost:3000'
$env:COOKIE_SECURE='false'
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Schema migrations and first-administrator creation run during application startup. Do not use the literal example environment values above; set your own credentials. Existing users are preserved.

## Frontend (Node.js 24+)

From `frontend/` in another terminal:

```powershell
npm ci
npm run dev
```

Open `http://localhost:3000`. Vite proxies `/api` to `127.0.0.1:8000`, keeping session cookies same-origin. Do not mix localhost and 127.0.0.1 when opening the browser; PUBLIC_ORIGIN must exactly match the browser origin, including port.

## Tests and migrations

The Docker test profile provides a separate PostgreSQL database. To run pytest manually, set DATABASE_URL to a dedicated database with a name ending `_test`, set PUBLIC_ORIGIN to `http://testserver`, set SECRET_KEY and ADMIN_PASSWORD, and run `pytest -q` from `backend/`. Integration tests deliberately clear that test database.

New schema migrations go in `backend/migrations/` using an ordered filename. Existing applied migrations are tracked in schema_migrations. Do not edit an already-applied migration to change a live schema; add the next migration.

## Collaboration

Keep one repository containing frontend, backend, migrations and docs. Use short feature branches and reviewed pull requests. Agree before changing request/response field names, status values, department policy or booking semantics. Never commit `.env`, database dumps or local passwords. The root `.gitignore` excludes these items.
