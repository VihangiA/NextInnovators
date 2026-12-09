from contextlib import contextmanager
from pathlib import Path
import psycopg
from psycopg.rows import dict_row
from .config import settings

@contextmanager
def connection(write=False):
 with psycopg.connect(settings().database_url,row_factory=dict_row,connect_timeout=10) as conn:
  conn.execute("SET LOCAL lock_timeout='15s'")
  conn.execute("SET LOCAL statement_timeout='30s'")
  if write:
   # Serialize mutations before checking availability. The lock is held to commit.
   # PostgreSQL READ COMMITTED queries after this lock see the preceding writer's commit.
   conn.execute('SELECT pg_advisory_xact_lock(732410)')
  yield conn

def migrate():
 with connection(write=True) as conn:
  conn.execute('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())')
  for path in sorted((Path(__file__).resolve().parent.parent/'migrations').glob('*.sql')):
   if not conn.execute('SELECT version FROM schema_migrations WHERE version=%s',(path.name,)).fetchone():
    conn.execute(path.read_text(),prepare=False)
    conn.execute('INSERT INTO schema_migrations(version) VALUES(%s)',(path.name,))

def changed(conn):
 conn.execute('UPDATE app_revision SET revision=revision+1 WHERE id=1')
