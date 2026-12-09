import os
import pytest
from urllib.parse import urlsplit
from fastapi.testclient import TestClient
from app.main import app
from app.db import migrate,connection

@pytest.fixture
def client():
 # These tests clear their database. Refuse every non-test database name.
 database=urlsplit(os.environ['DATABASE_URL']).path.rsplit('/',1)[-1]
 if not database.endswith('_test'):raise RuntimeError('Integration tests require a dedicated database whose name ends in _test.')
 migrate()
 with connection(write=True) as conn:
  conn.execute('TRUNCATE users,facilities,timetable_sessions,bookings,booking_documents,booking_counters,notifications,audit_logs,auth_sessions,login_attempts RESTART IDENTITY CASCADE')
  conn.execute('UPDATE app_revision SET revision=0 WHERE id=1')
 with TestClient(app) as c:yield c
