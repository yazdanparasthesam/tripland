"""Account store with local SQLite and optional PostgreSQL support.

This preserves existing users and sessions; it is not Django's auth ORM and is
not a substitute for production-grade identity and abuse controls.
"""
from contextlib import contextmanager
import hashlib
import hmac
import os
from pathlib import Path
import secrets
import sqlite3
import time

from django.http import JsonResponse

try:
    import psycopg
    from psycopg.rows import dict_row
except ImportError:
    psycopg = None

DB_PATH = os.environ.get('TRIPLAND_DB', str(Path(__file__).resolve().parents[1] / 'tripland.sqlite3'))
SESSION_SECONDS = 60 * 60 * 24 * 7


def postgres_enabled():
    return bool(os.environ.get('DATABASE_URL', '').strip())


class PostgresConnection:
    """Minimal adapter for the parameterized queries used by account views."""
    def __init__(self, db):
        self.db = db

    def execute(self, query, params=()):
        return self.db.execute(query.replace('?', '%s'), params)

    def commit(self):
        self.db.commit()


@contextmanager
def connect():
    """Use PostgreSQL when configured; otherwise preserve the local SQLite store."""
    if postgres_enabled():
        if psycopg is None:
            raise RuntimeError('Install psycopg to use DATABASE_URL')
        with psycopg.connect(os.environ['DATABASE_URL'], row_factory=dict_row, connect_timeout=10) as db:
            yield PostgresConnection(db)
        return
    db = sqlite3.connect(DB_PATH, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys = ON')
    db.execute("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL, theme TEXT NOT NULL DEFAULT 'light')")
    db.execute('CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL)')
    db.commit()
    try:
        with db:
            yield db
    finally:
        db.close()


def integrity_errors():
    return (sqlite3.IntegrityError, psycopg.IntegrityError) if psycopg else (sqlite3.IntegrityError,)


def derive(password, salt):
    """Derive a scrypt password hash using the user's stored hexadecimal salt."""
    return hashlib.scrypt(password.encode('utf-8'), salt=bytes.fromhex(salt), n=16384, r=8, p=1, dklen=32).hex()


def digest(token):
    """Hash an opaque session token before storing or looking it up."""
    return hashlib.sha256(token.encode()).hexdigest()


def current_user(request, db):
    """Return the authenticated user's public fields, or None for an invalid session."""
    token = request.COOKIES.get('tripland_session')
    if not token or len(token) > 128:
        return None
    row = db.execute('SELECT users.id, users.name, users.email, users.theme FROM users JOIN sessions ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.expires_at > ?', (digest(token), int(time.time()))).fetchone()
    return dict(row) if row else None


def public_user(db, user_id):
    """Fetch the non-secret account fields exposed to the frontend."""
    return dict(db.execute('SELECT id, name, email, theme FROM users WHERE id = ?', (user_id,)).fetchone())


def create_session(request, response, db, user_id):
    """Rotate the browser's session and issue an HTTP-only, SameSite cookie."""
    token = secrets.token_urlsafe(32)
    db.execute('DELETE FROM sessions WHERE expires_at <= ?', (int(time.time()),))
    old = request.COOKIES.get('tripland_session')
    if old and len(old) <= 128:
        db.execute('DELETE FROM sessions WHERE token_hash = ?', (digest(old),))
    db.execute('INSERT INTO sessions VALUES (?, ?, ?)', (digest(token), user_id, int(time.time()) + SESSION_SECONDS))
    db.commit()
    secure = request.is_secure() or request.headers.get('x-forwarded-proto', '').split(',')[0].strip() == 'https' or os.environ.get('COOKIE_SECURE') == '1'
    response.set_cookie('tripland_session', token, max_age=SESSION_SECONDS, httponly=True, secure=secure, samesite='Strict', path='/')


def valid_credentials(data, signup=False):
    """Normalize and validate account fields; return a tuple or None if invalid."""
    email, password, name = data.get('email'), data.get('password'), data.get('name')
    if not isinstance(email, str) or not isinstance(password, str):
        return None
    email = email.strip().lower()
    if not (3 <= len(email) <= 254 and email.count('@') == 1 and not any(c.isspace() for c in email) and all(email.split('@')) and '.' in email.split('@')[1] and 8 <= len(password) <= 128):
        return None
    if signup and (not isinstance(name, str) or not (1 <= len(name.strip()) <= 80)):
        return None
    return email, password, name.strip() if signup else None
