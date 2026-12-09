# Requirements coverage

| Workflow | Implementation |
| --- | --- |
| Four role portals | React login + role-specific dashboards; database-derived API permissions |
| Resource discovery | Capacity/type/department/location/equipment search and resource details |
| Hall requests | Date/time/capacity search, purpose/contact details, configurable PDF requirement |
| Hall review | Approve/decline with remarks, eligible hall reassignment, calendar/history and cancellations |
| Laboratory requests | Department access, selected lab/date/slot, approved occupancy and available seats |
| Instructor review | Assigned-lab request queue, approval conflict/capacity recheck, declines, accepted history and attendance |
| Academic timetable | Semester-bounded weekly entries and dated one-off practicals |
| Closures / holidays | Dated closure entries blocking each affected facility |
| Instructor priority | Conflict references must be resolved explicitly before a rescheduled practical is added |
| Student withdrawals | Own pending requests only |
| Staff cancellations | Reason required; applicant and relevant staff notified |
| Notifications | Specific recipients, independent read state, click-through details, shared live refresh |
| Persistent storage | PostgreSQL users, facilities, sessions, bookings, documents, notifications, sessions and logs |
| Concurrent approvals | Transaction-scoped PostgreSQL lock protects read/check/update sequence |
| Secure authentication | Password hashing, HTTP-only JWT cookie, revocable sessions, CSRF and role/assignment validation |
| Password visibility | Eye controls at login, credential setup/reset and account password change |
| Administration | Account CRUD through create/edit/deactivate, secure credential reset, facility management and assignment, timetable CRUD, logs |
| Original PDF access | Parsed server upload, authenticated preview/download, database persistence and backup |
| Server time | Server-stamped events; browser clock offset refreshed from API; Asia/Colombo formatting |
| Professional interface | Neutral Faculty Resource Portal name, task-focused About page, no redundant login format badge |
| Team handover | Source, schema migrations, dependency manifests, Dockerfiles, Compose, API docs, Postman and tests |

The server starts without invented resource capacities or timetable entries. Enter the faculty-approved facilities, booking policies, users and academic calendar using administration before normal operation.
