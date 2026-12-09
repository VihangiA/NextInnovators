# Navig8 EFac — Run locally on Windows WITHOUT Docker

This guide uses **your existing** PostgreSQL 17 installation, existing database
`resource_portal_db`, and database role `resource_portal_user`. No additional
PostgreSQL role or database is needed. No Docker files or Docker launcher scripts
are included in this package.

## 0. What runs where?

- **PostgreSQL**: Windows service on `127.0.0.1:5432`, stores records.
- **FastAPI**: Python process on `127.0.0.1:8000`, applies permissions and saves bookings.
- **React/Vite**: Node process on `127.0.0.1:3000`, displays the interface and forwards `/api` requests to FastAPI.
- **pgAdmin Query Tool**: optional inspection tool; the application does not need it open.

All commands below are intended for **VS Code's PowerShell terminal**, opened
at the project folder containing `frontend` and `backend`. Read each before running.
Do **not** paste any secrets into chat.

## 1. Confirm installed software

```powershell
py --version
node --version
npm --version
```

The included Vite version declares **Node.js 24+**. Upgrade Node.js to a supported
version before trying to run this specific frontend. PostgreSQL 17 is already
installed according to your local setup.

## 2. Create your private local settings

Copy `.env.local.example` to `.env.local` using File Explorer or VS Code
(right click → Copy / Paste, then rename). No script is required.

Edit **only** `.env.local`:

- `DB_PASSWORD`: password you previously set for `resource_portal_user`.
- `SECRET_KEY`: a new random application secret (not your database password).
- `ADMIN_PASSWORD`: a **different** password of at least 12 characters for
  the Navig8 `sysadmin` website login.
- Leave `DB_NAME=resource_portal_db`, `DB_USER=resource_portal_user`, and
  `PUBLIC_ORIGIN=http://127.0.0.1:3000` as shown.

To generate a secret, **this command only prints a random string**; it does
not modify any files:

```powershell
py -c "import secrets; print(secrets.token_urlsafe(48))"
```

Paste the printed secret into `SECRET_KEY` in `.env.local`. The `.env.local`
file is ignored by Git. **Don't share it, or screenshots showing passwords.**

## 3. Install backend packages in an isolated Python environment

These commands create `.venv` in the project, then install dependencies listed
in `backend/requirements.txt`. They do **not** edit your PostgreSQL database.

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

`psycopg` is the Python PostgreSQL driver, `fastapi` handles API requests,
`uvicorn` runs the web server, and `python-dotenv` reads `.env.local`.

## 4. Start backend — note the first-run database effect

**Important:** On the first successful startup, `backend/app/main.py` calls
`migrate()` and `bootstrap()`. That automatically creates the schema in
`resource_portal_db`, records the migration in `schema_migrations`, and inserts
an initial `sysadmin` application user **only if the `users` table is empty**.
This does **not** create a PostgreSQL role or another database.

To review the SQL changes **before** starting, open:
`backend/migrations/001_initial.sql` in VS Code.

Open a first VS Code terminal:

```powershell
cd backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Leave this terminal open. Verify in a browser:

- `http://127.0.0.1:8000/api/health` — should return `{"status":"ok", ...}`.
- `http://127.0.0.1:8000/api/docs` — interactive FastAPI documentation.

If startup fails, read the terminal error before doing anything else.
Common causes include wrong `DB_PASSWORD`, a stopped PostgreSQL service,
missing Python packages, or insufficient permissions to create tables.

## 5. Start frontend

Open a **second** VS Code terminal in the project root:

```powershell
cd frontend
npm ci
npm run dev
```

- `npm ci` installs packages exactly from `package-lock.json`; it does not
  write to PostgreSQL. It may execute package installation scripts.
- `npm run dev` starts the local Vite development server. Its `/api` proxy
  forwards requests to the FastAPI process on port 8000.

Open **http://127.0.0.1:3000** in Chrome. Use the admin username and password
from `.env.local`. On first login, the app may require you to change the
initial password; this is intentional.

**Do not** use `localhost:8080` for this non-Docker setup: port 8080 was the
old Docker/nginx URL. Use `127.0.0.1:3000` consistently so login cookies and
origin checks match.

## 6. Understand user creation

`resource_portal_user` is the **PostgreSQL connection role**. It is not a
student or instructor website account. After `sysadmin` logs in, add students,
instructors and hall administrators using the app's user-management interface.
They are stored as rows in `users` inside `resource_portal_db`.

## 7. Verify tables in pgAdmin (READ ONLY)

In Query Tool on `resource_portal_db`, execute:

```sql
SELECT current_user, current_database();
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
```

This shows the connected role/database and the tables created by the app.
Avoid manual INSERT/UPDATE/DELETE statements while learning this project.

## 8. Stop and restart

Press **Ctrl+C** separately in the FastAPI and Vite terminals. PostgreSQL
remains running as a Windows service; closing pgAdmin does not stop it.
On later days you only need the backend command from step 4 and the frontend
command `npm run dev` from step 5 (assuming dependencies are installed).

## 9. Tests (without modifying the application database)

For pure-Python unit tests (not database integration tests):

```powershell
cd backend
..\.venv\Scripts\python.exe -m unittest discover -s tests -p test_unit.py -v
```

For frontend checks (from `frontend`):

```powershell
npm run lint
npm test
npm run build
```

**Never run the PostgreSQL integration tests against `resource_portal_db`.**
The test fixture truncates application tables. It refuses databases whose
name does not end in `_test`, but you should still use a separate test
instance/database and credentials once ready. No integration-test setup is
included in these beginner steps.

## 10. Troubleshooting

- `psql not recognized`: CLI PATH issue; unrelated to FastAPI if PostgreSQL
  works. pgAdmin already verified your connection.
- `connection refused`: PostgreSQL service stopped or wrong DB_HOST/port.
- `password authentication failed`: check `DB_USER` and `DB_PASSWORD`.
- `permission denied for schema public`: the database role lacks CREATE
  privileges in `public`; ask before changing grants.
- `SECRET_KEY must ...`: replace placeholder with a random 32+ character key.
- `ADMIN_PASSWORD ...`: select a 12+ character initial admin password.
- Frontend cannot connect: ensure backend health URL works and Vite is at
  exactly `http://127.0.0.1:3000`.
- Can't log in with your newly changed `.env.local` admin password: admin
  credentials are used to bootstrap an **empty** users table, not reset an
  existing admin. Do not drop tables to reset a password.

### What changed from the original package?

Only the local development **configuration support** and documentation:
`backend/app/config.py` reads `.env.local` and can form a PostgreSQL URL from
explicit DB_* fields; `backend/requirements.txt` adds `python-dotenv`; and
this manual guide and private config template were added. The Docker files and
launchers were removed from this package because this version does not use them.
Business logic, database migrations and React screens were left unchanged.
