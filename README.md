# Faculty Resource Portal

A connected faculty facility reservation system using React, TypeScript, FastAPI and PostgreSQL. Students request lecture halls or laboratory access; authorized staff review requests, manage schedules, and send in-app notifications. The interface uses Sri Lanka time.

## Run on Windows (no Docker)

Follow [**WINDOWS\_NO\_DOCKER.md**](WINDOWS_NO_DOCKER.md). It uses PostgreSQL installed on your computer, Python 3.12+ for the API and Node.js 24+ for the frontend.

In short: copy `.env.local.example` to `.env.local` and fill in your values, start the API from `backend/` with uvicorn, start the frontend from `frontend/` with `npm run dev`, then open **http://127.0.0.1:3000**. Choose **System Admin**, enter the administrator username and password from `.env.local`, and set your own password when prompted.

## Configure the faculty

1. In **Users**, add laboratory instructors, hall administrators, and student accounts. Enter actual names, email addresses, departments and student index numbers. Initial passwords must contain at least 12 characters; each user chooses their own password at first sign-in.
2. In **Facilities**, add the actual halls and laboratories, capacities, locations and equipment. Assign an active instructor to each active laboratory using the instructor selector.
3. Choose each laboratory's policy: individual workstation seats or the entire laboratory. Set authorized departments and opening hours. For halls, select whether an authorization letter is required.
4. In **Timetable**, enter recurring academic sessions with semester start/end dates. Enter holidays, maintenance or other blocked periods as one-off **Closure** sessions. A faculty-wide holiday requires a closure for each affected facility.
5. Sign in as a student from a separate browser profile. Submit a request for an available period. Sign in as the assigned instructor or hall administrator from another profile and review it.

Accounts and facility records are created by your administrator; no shared passwords or fabricated bookings are installed. A laboratory cannot be activated without an assigned instructor. Records with history should be deactivated rather than deleted.

## Booking behavior

* Students can discover resources by name, type, department, location, equipment and minimum capacity.
* Academic sessions, rescheduled practicals and closures block requests before approval.
* A pending request does not consume capacity. Approval rechecks capacity and conflicts inside a PostgreSQL transaction before committing.
* Individual laboratory reservations consume one workstation. Whole-laboratory reservations block the complete room.
* A student cannot create overlapping active requests. Hall attendance cannot exceed capacity.
* Hall administrators can assign an alternative eligible hall before approval; its capacity, availability and letter policy are rechecked.
* A student may withdraw their own pending request. Authorized staff may cancel approved reservations with a reason. Instructors can manage only assigned laboratories. Administrators can resolve reservations from the Bookings screen.
* Timetable changes that would conflict with approved reservations are rejected with the affected references. Review and cancel affected reservations explicitly, with a reason, before adding the academic session.
* Instructors can record attendance for approved lab reservations once the reservation begins.
* References such as `HALL-20261102-0001` are allocated by the server and identify requests throughout their lifecycle.

## Documents and notifications

Original PDF authorization letters (maximum 5 MB, unencrypted) are validated on the server and stored as PostgreSQL binary data linked to the booking. Only the applicant, authorized staff or administrator can retrieve them. The viewer displays the uploaded file and provides a real file download. It does not generate a signature form or provide a print action.

Each notification has a specific recipient and an independent read status. Clicking a booking notification opens that request. Server-sent events deliver revision changes to signed-in browsers within approximately two seconds; the browser also refreshes on focus and periodically to recover from interrupted connections. The header clock is adjusted from the server's clock, and all displayed timestamps use `Asia/Colombo`. Keep the server's operating-system clock synchronized.

## Stop and restart

Press **Ctrl+C** in the API and Vite terminals to stop them. PostgreSQL keeps running as a Windows service and retains all data. See sections 8 and 10 of `WINDOWS\_NO\_DOCKER.md` for restarting and troubleshooting.

## Tests

Frontend checks (Node.js 24 or newer), from `frontend/`:

```powershell
npm ci
npm run lint
npm test
npm run build
```

If your npm installation blocks esbuild's installation script, review it using `npm install-scripts ls`, then approve it with `npm install-scripts approve esbuild` and rerun `npm ci`.

Python unit checks, after installing backend dependencies:

```powershell
cd backend
..\\.venv\\Scripts\\python.exe -m unittest discover -s tests -p test\_unit.py -v
```

The PostgreSQL integration tests (`backend/tests/test\_integration.py`) clear their database. They refuse any database whose name does not end in `\_test`; create a separate empty database for them and never point them at your real data. See `docs/DEVELOPMENT.md` for the required environment variables.

See `VALIDATION.md` for checks actually executed while preparing this archive and those still requiring a PostgreSQL runtime.

## Backup and restore

Use PostgreSQL's own tools against your database (for example `pg\_dump -Fc` and `pg\_restore`, or pgAdmin's Backup/Restore dialogs). Backups contain accounts, booking history, notifications and original PDFs; keep them and `.env.local` private.

## Network access and HTTPS

The default setup is for one computer (`127.0.0.1`). For an Internet-facing installation, serve the built frontend and proxy `/api/` to FastAPI behind an HTTPS reverse proxy, set `PUBLIC\_ORIGIN` to the exact HTTPS origin and `COOKIE\_SECURE='true'`, and keep PostgreSQL and FastAPI private. Configure database backups and host time synchronization. HTTP-only JWT cookies, server-side session revocation, CSRF checks, password hashing, per-recipient authorization and request validation are implemented in the API.

## Files

|Location|Contents|
|-|-|
|`frontend/`|React screens, shared components, API client, live updates, strict TypeScript configuration and tests|
|`backend/app/`|FastAPI routes, authentication, PostgreSQL queries, serializers and booking rules|
|`backend/migrations/`|Versioned PostgreSQL schema migrations applied at startup|
|`backend/tests/`|Unit tests and PostgreSQL integration tests|
|`docs/`|API reference, database design, requirements mapping and Postman collection|

Interactive API documentation is at **http://127.0.0.1:8000/api/docs**. Its OpenAPI schema is at `/api/openapi.json`. Use a browser session for authenticated API requests; mutations require the session's `X-CSRF-Token`.

