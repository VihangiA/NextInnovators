"""Local Windows and Docker settings for the Faculty Resource Portal.

Local mode reads .env.local in the project root. Docker can continue to supply
DATABASE_URL and other settings directly through environment variables.
"""
import os
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import quote
from dotenv import load_dotenv

# The file is private and is intentionally not tracked by Git.
# override=False: an explicitly provided environment variable takes precedence.
load_dotenv(Path(__file__).resolve().parents[2] / '.env.local', override=False)

@dataclass(frozen=True)
class Settings:
    database_url: str
    secret_key: str
    secure_cookie: bool
    origin: str
    session_hours: int = 8


def settings() -> Settings:
    key = os.environ.get('SECRET_KEY', '')
    if len(key) < 32:
        raise RuntimeError('SECRET_KEY must be at least 32 characters; set it in .env.local.')

    url = os.environ.get('DATABASE_URL', '')
    if not url:
        # psycopg 3 accepts standard PostgreSQL URLs. Encode user/password so
        # punctuation in a password cannot break URL parsing.
        host = os.environ.get('DB_HOST', '127.0.0.1')
        port = os.environ.get('DB_PORT', '5432')
        name = os.environ.get('DB_NAME', 'resource_portal_db')
        user = os.environ.get('DB_USER', 'resource_portal_user')
        password = os.environ.get('DB_PASSWORD', '')
        if not password:
            raise RuntimeError('Set DB_PASSWORD in .env.local for your local PostgreSQL account.')
        url = (f'postgresql://{quote(user, safe="")}:{quote(password, safe="")}'
               f'@{host}:{port}/{quote(name, safe="")}')
    if not url.startswith(('postgresql://', 'postgres://')):
        raise RuntimeError('The database connection must point to PostgreSQL.')
    return Settings(
        url, key,
        os.getenv('COOKIE_SECURE', 'false').lower() == 'true',
        os.getenv('PUBLIC_ORIGIN', 'http://127.0.0.1:3000').rstrip('/')
    )
