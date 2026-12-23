"""Storage-backed abuse limits for experimental deployments."""
import hashlib
import sqlite3
import time

from . import accounts

# Request quotas are deliberately modest; they are not a substitute for WAF controls.
LIMITS = {
    '/api/auth/login': (10, 600), '/api/auth/signup': (5, 3600),
    '/api/chat': (20, 60), '/api/route': (30, 60), '/api/trip-places': (60, 60),
}


def allowed(request):
    """Atomically count requests by remote peer and endpoint; do not trust client headers."""
    policy = LIMITS.get(request.path)
    if request.method != 'POST' or not policy:
        return True
    limit, window = policy
    # On an untrusted reverse proxy this may be the proxy address, so quotas can
    # be shared by users. Configure the ASGI server's trusted proxies explicitly.
    peer = request.META.get('REMOTE_ADDR', '') or 'unknown'
    key = hashlib.sha256(f'{request.path}|{peer}'.encode()).hexdigest()
    now = int(time.time())
    if accounts.postgres_enabled():
        try:
            # One atomic upsert serializes competing updates to the same key.
            with accounts.connect() as db:
                row = db.execute('''INSERT INTO request_limits (key, window_start, count)
                    VALUES (?, ?, 1) ON CONFLICT (key) DO UPDATE SET
                    window_start = CASE WHEN request_limits.window_start <= ? THEN ? ELSE request_limits.window_start END,
                    count = CASE WHEN request_limits.window_start <= ? THEN 1 ELSE request_limits.count + 1 END
                    RETURNING count''', (key, now, now - window, now, now - window)).fetchone()
                return row['count'] <= limit
        except (accounts.psycopg.Error, OSError):
            # Fail closed, but distinguish an outage from a quota violation.
            return None
    db = sqlite3.connect(accounts.DB_PATH, timeout=5, isolation_level=None)
    try:
        db.execute('CREATE TABLE IF NOT EXISTS request_limits (key TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL)')
        db.execute('BEGIN IMMEDIATE')
        db.execute('DELETE FROM request_limits WHERE window_start < ?', (now - 3600,))
        row = db.execute('SELECT window_start, count FROM request_limits WHERE key = ?', (key,)).fetchone()
        if not row or now - row[0] >= window:
            db.execute('INSERT OR REPLACE INTO request_limits VALUES (?, ?, 1)', (key, now))
            result = True
        elif row[1] >= limit:
            result = False
        else:
            db.execute('UPDATE request_limits SET count = count + 1 WHERE key = ?', (key,))
            result = True
        db.commit()
        return result
    except sqlite3.Error:
        db.rollback()
        # Fail closed if storage is unavailable rather than bypassing quotas.
        return None
    finally:
        db.close()
