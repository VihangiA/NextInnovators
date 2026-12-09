# Architecture and database design

The browser uses one origin. Nginx serves compiled React files and proxies `/api/` to FastAPI. The API connects to PostgreSQL through psycopg; database credentials never enter frontend code. PostgreSQL is the authoritative store. The frontend does not persist accounts, bookings, notifications or authorization rules in browser storage.

The initial administrator is bootstrapped only when the users table is empty. Passwords use PBKDF2-HMAC-SHA256 with 600,000 iterations and an independent random salt. The browser receives an HTTP-only JWT cookie. JWT IDs are checked against revocable server-side sessions. Roles and facility assignments are reloaded from the database; selecting a role in the login form grants no permissions.

All state mutations acquire a PostgreSQL transaction-scoped advisory lock before reading mutable booking state. Under READ COMMITTED isolation, subsequent queries see prior committed mutations. Approval checks and status/capacity updates then commit atomically. The same lock covers schedule/facility updates, so an approval cannot race a conflicting timetable or capacity change. This coarse lock deliberately favors correctness for a faculty-scale deployment. If write throughput later requires finer locks, replace it with consistently ordered facility/day and student/day locks while retaining the concurrent-approval tests.

| Table | Purpose |
| --- | --- |
| users | Stable UUID identities, role, department, password hash, activation and password-change state |
| facilities | Hall/lab type, capacity, booking policy, equipment, hours, authorized departments, instructor UUID |
| timetable_sessions | Semester-bounded weekly sessions, dated rescheduled sessions and closures |
| bookings | Readable reference, student/facility relationships, date/time, status, attendance and decision/cancellation metadata |
| booking_documents | Original PDF bytes, filename and SHA-256; one attachment per hall request |
| booking_counters | Atomic per-day/type reference sequence |
| notifications | Specific recipient, optional related booking, read status and timestamp |
| audit_logs | Actor, action, affected reference and server timestamp |
| auth_sessions | JWT session UUID, CSRF secret and expiry |
| login_attempts | Rate-limit counters for unsuccessful sign-ins |
| app_revision | Committed state revision used for live refresh |
| schema_migrations | Successfully applied schema versions |

Bookings and notifications commit in the same transaction. Application timestamps are PostgreSQL timestamptz values; booking dates/times represent Sri Lanka wall-clock time. Slot overlap uses half-open intervals: [start, end), so adjacent reservations do not conflict. Capacity is the maximum concurrent occupancy, not the sum of all requests touching a broad period.

Snapshots expose only authorized booking records. Students receive their own bookings; instructors receive assigned-lab bookings; hall administrators receive hall bookings; system administrators receive all. Availability occupancy is projected separately without applicant identities so students can see correct capacity without seeing classmates' records. Notification queries always filter the exact recipient UUID.

Original documents live in the database, so the database backup includes them. Authorization is checked each time a document is fetched. Files are limited to 5 MB, parsed as PDFs, and encrypted files are rejected. Uploaded filenames are treated as display metadata rather than filesystem paths. The application does not claim document-signature validation.

Server-sent events emit a revision change, never private booking contents. Each authenticated browser then refreshes its authorized state. Events are checked approximately every two seconds across API workers using the shared revision row; there is no process-local event bus that loses cross-worker updates. Streams revalidate sessions and end when access expires. HTTP refresh on focus and every 15 seconds recovers interrupted streams.

The application retains historical users/facilities rather than cascading deletions through reservation records. Changing an instructor assignment, deactivating a facility or reducing capacity is rejected when it would invalidate approved bookings. Existing reservations must be resolved explicitly.
