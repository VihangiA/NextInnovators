CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY, role text NOT NULL CHECK (role IN ('STUDENT','INSTRUCTOR','HALL_ADMIN','DEV_TEAM')),
 name text NOT NULL, username text NOT NULL, password_hash text NOT NULL, email text NOT NULL,
 index_number text, department text NOT NULL DEFAULT 'Computer Engineering', title text NOT NULL DEFAULT '',
 is_active boolean NOT NULL DEFAULT true, must_change_password boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_username_unique ON users(lower(username));
CREATE UNIQUE INDEX users_index_unique ON users(lower(index_number)) WHERE index_number IS NOT NULL;
CREATE TABLE facilities (
 id uuid PRIMARY KEY, name text NOT NULL, code text NOT NULL UNIQUE, type text NOT NULL CHECK(type IN ('HALL','LAB')),
 capacity integer NOT NULL CHECK(capacity>0 AND capacity<=10000), building text NOT NULL, floor text NOT NULL DEFAULT '',
 department text NOT NULL DEFAULT 'Computer Engineering', equipment jsonb NOT NULL DEFAULT '[]',
 assigned_instructor_id uuid REFERENCES users(id), is_active boolean NOT NULL DEFAULT true,
 description text NOT NULL DEFAULT '', letter_required boolean NOT NULL DEFAULT false,
 booking_mode text NOT NULL DEFAULT 'SEAT' CHECK(booking_mode IN ('SEAT','ROOM')),
 open_time time NOT NULL DEFAULT '08:00', close_time time NOT NULL DEFAULT '18:00',
 allowed_departments jsonb NOT NULL DEFAULT '["Computer Engineering"]', CHECK(open_time<close_time)
);
CREATE TABLE timetable_sessions (
 id uuid PRIMARY KEY, facility_id uuid NOT NULL REFERENCES facilities(id), batch text NOT NULL DEFAULT '',
 day_of_week text CHECK(day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
 start_time time NOT NULL, end_time time NOT NULL, module_code text NOT NULL DEFAULT '', module_name text NOT NULL,
 session_type text NOT NULL CHECK(session_type IN ('Lecture','Practical','Discussion','Seminar','Closure')),
 instructor_initials text NOT NULL DEFAULT '', is_rescheduled boolean NOT NULL DEFAULT false,
 specific_date date, valid_from date, valid_until date, created_by uuid NOT NULL REFERENCES users(id),
 CHECK(start_time<end_time), CHECK(valid_from IS NULL OR valid_until IS NULL OR valid_from<=valid_until),
 CHECK((specific_date IS NOT NULL) OR (day_of_week IS NOT NULL AND valid_from IS NOT NULL AND valid_until IS NOT NULL))
);
CREATE INDEX timetable_facility_idx ON timetable_sessions(facility_id);
CREATE TABLE bookings (
 id text PRIMARY KEY, facility_id uuid NOT NULL REFERENCES facilities(id), student_id uuid NOT NULL REFERENCES users(id),
 booking_type text NOT NULL CHECK(booking_type IN ('HALL','LAB')), date date NOT NULL,
 start_time time NOT NULL, end_time time NOT NULL, seats_requested integer NOT NULL CHECK(seats_requested>0),
 purpose text NOT NULL, contact_number text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'PENDING'
 CHECK(status IN ('PENDING','APPROVED','DECLINED','CANCELLED')),
 created_at timestamptz NOT NULL DEFAULT now(), reviewed_by uuid REFERENCES users(id), reviewed_at timestamptz,
 review_decision_reason text, cancelled_by uuid REFERENCES users(id), cancelled_at timestamptz, cancellation_reason text,
 reassigned_from_hall_id uuid REFERENCES facilities(id), attended boolean NOT NULL DEFAULT false,
 CHECK(start_time<end_time)
);
CREATE INDEX bookings_availability_idx ON bookings(facility_id,date,status,start_time,end_time);
CREATE INDEX bookings_student_idx ON bookings(student_id,date);
CREATE TABLE booking_documents (
 booking_id text PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE, filename text NOT NULL,
 contents bytea NOT NULL CHECK(octet_length(contents)<=5242880), sha256 text NOT NULL
);
CREATE TABLE booking_counters (prefix text PRIMARY KEY, last_value integer NOT NULL);
CREATE TABLE notifications (
 id uuid PRIMARY KEY, recipient_user_id uuid NOT NULL REFERENCES users(id), title text NOT NULL,
 message text NOT NULL, type text NOT NULL CHECK(type IN ('INFO','SUCCESS','WARNING','ALERT')),
 is_read boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), related_booking_id text REFERENCES bookings(id)
);
CREATE INDEX notifications_recipient_idx ON notifications(recipient_user_id,created_at DESC);
CREATE TABLE audit_logs (
 id bigserial PRIMARY KEY, actor_id uuid REFERENCES users(id), actor_name text NOT NULL, actor_role text NOT NULL,
 action text NOT NULL, details text NOT NULL, timestamp timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE auth_sessions (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), csrf_token text NOT NULL,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE login_attempts (key text PRIMARY KEY, failures integer NOT NULL DEFAULT 0, window_start timestamptz NOT NULL DEFAULT now());
CREATE TABLE app_revision (id integer PRIMARY KEY CHECK(id=1), revision bigint NOT NULL DEFAULT 0);
INSERT INTO app_revision(id) VALUES(1);
