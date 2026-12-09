# API reference

All routes are under `/api`. JSON models use camelCase fields matching TypeScript types. An authenticated HTTP-only cookie is required except for login, health and the API schema. Mutating requests also require `X-CSRF-Token` from login or `/auth/me`. Responses never include password hashes or document bytes in state snapshots.

| Method | Route | Access / behavior |
| --- | --- | --- |
| GET | /health | Database health and UTC server time |
| POST | /auth/login | Username, password, role; sets session cookie and returns user + csrfToken |
| GET | /auth/me | Current account and csrfToken |
| POST | /auth/password | currentPassword, newPassword; revokes prior sessions and rotates current session |
| POST | /auth/logout | Revokes session and clears cookie |
| GET | /state | Role-filtered application state, aggregate occupancy, revision and server time |
| GET | /events | Authenticated SSE stream (`update`, `expired`, heartbeat) |
| GET | /facilities | Facility catalogue |
| GET | /facilities/labs/{uuid}/slots?date=YYYY-MM-DD | Server-calculated laboratory slot list |
| GET | /bookings | Role-filtered request list |
| GET | /notifications | Current recipient’s notification list |
| GET | /facilities/{uuid}/availability?date=YYYY-MM-DD&start=HH:MM&end=HH:MM | Server-calculated availability for the selected interval |
| POST | /bookings/halls | Multipart `payload` JSON plus optional/required `letter` PDF |
| POST | /bookings/labs | JSON facilityId, date, startTime, endTime, purpose |
| GET | /bookings/{reference} | Authorized booking details |
| POST | /bookings/{reference}/decision | Assigned instructor / hall administrator; action approve/decline, reason, optional reassignHallId |
| POST | /bookings/{reference}/cancel | Applicant withdrawing pending request, authorized staff or administrator; required reason |
| PUT | /bookings/{reference}/attendance | Assigned instructor; attended boolean; approved lab request after its start |
| GET | /bookings/{reference}/document | Authorized original PDF preview |
| GET | /bookings/{reference}/document?download=true | Authorized original PDF download |
| POST | /notifications/{uuid}/read | Recipient only |
| POST | /notifications/read-all | Current recipient only |
| POST | /users | Administrator creates an account |
| PUT | /users/{uuid} | Administrator edits profile, role, department and activation |
| POST | /users/{uuid}/reset-password | Administrator sets initial credentials and revokes all sessions |
| POST | /facilities | Administrator creates a facility |
| PUT | /facilities/{uuid} | Administrator edits facility, assignment, equipment and policy |
| DELETE | /facilities/{uuid} | Administrator; rejected when referenced by history |
| POST | /timetable | Administrator adds weekly session/closure; assigned instructor adds dated practical |
| PUT | /timetable/{uuid} | Authorized schedule edit with conflict checks |
| DELETE | /timetable/{uuid} | Authorized schedule removal |

A hall multipart payload is JSON containing facilityId, date, startTime, endTime, attendees, purpose and optional contactNumber. Use a file part named `letter` for the PDF. Pending requests do not reserve seats or rooms.

Common errors: 401 expired/invalid session; 403 role, assignment, department or CSRF failure; 404 unavailable record; 409 scheduling/capacity/concurrent-state conflict; 413 upload limit; 422 invalid data; 429 sign-in rate limit. Error bodies contain a safe human-readable `detail`. Submitted passwords are omitted from validation error responses.

`/api/openapi.json` supplies the live model schemas. Import `postman_collection.json`, set baseUrl, role, username and password, then run Login. Its test script retains csrfToken; the cookie jar retains the session cookie. Change initial credentials before protected routes. Set facilityId, reference and recordId to values created in your database.
