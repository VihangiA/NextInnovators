# Validation record

Prepared on 2 November 2026.

## Executed successfully

- Frontend strict TypeScript checking: `npm run lint`.
- Ten frontend automated tests: role screens with empty persisted state, password visibility and login copy, notification-to-request navigation and approval API wiring, campus time, semester boundaries, dynamic opening-hour slots and adjacent-booking occupancy.
- Nineteen Python unit tests using the actual scheduling, password-hashing and Pydantic validation code. Covers overlap boundaries, semester/date rules, capacity peaks, salted password hashes, password whitespace, invalid dates/roles, blank purposes and rejecting client-supplied approval status.
- Python compilation for backend modules and scripts.
- Static checking of literal SQL placeholder counts against literal argument tuples.
- Production React build.

The frontend tests use controlled HTTP responses to inspect interface behavior and request wiring. They do not execute PostgreSQL or substitute for the server integration suite.

## Included and awaiting execution in a PostgreSQL runtime

`docker compose --profile test run --build --rm tests` runs the real FastAPI handlers against an isolated PostgreSQL database. The integration tests cover cross-account requests and approvals, final-seat concurrent approvals, protected PDF upload/download, timetable conflicts, persistent notifications and read-state privacy, required/invalid PDF handling, logout/CSRF, account session revocation, department restrictions, facility-change protection, and overlapping hall approvals.

This preparation environment has no Docker daemon or PostgreSQL server, and package-download policy blocked installation of the Python HTTP/database dependencies. Consequently the FastAPI server startup, migrations, SQL execution, Docker image builds and PostgreSQL integration tests have not been executed here. No claim is made that those checks passed.

Native browser rendering/download behavior, mobile/keyboard accessibility, HTTPS hosting, backup restoration and LAN access also require verification on the target installation. The current record is evidence of the checks above, not a zero-defect or deployment certification.

## Acceptance sequence on the target computer

1. Start Docker Desktop, run configuration and start the Compose services. Verify all service health checks.
2. Run the isolated PostgreSQL integration suite and require a clean pass.
3. Create real faculty accounts, facilities, assignments and semester timetables.
4. In separate browser profiles, exercise student submission, assigned-staff approval, notification click-through, capacity changes, rejection, cancellation and rescheduled practical conflicts.
5. Upload a valid PDF, restart services, then retrieve and download the original attachment from the authorized account; verify another student cannot access it.
6. Check the four timetable color states, small-screen layouts, password eye controls, server clock and attendance workflow.
7. Take a database backup and verify restoration in a separate installation before relying on the backup procedure.
