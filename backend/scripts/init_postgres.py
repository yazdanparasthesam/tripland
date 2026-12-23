"""Create Tripland's PostgreSQL tables. Run explicitly before serving traffic."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import psycopg

url = os.environ.get('DATABASE_URL', '').strip()
if not url:
    raise SystemExit('Set DATABASE_URL before initializing PostgreSQL.')
with psycopg.connect(url, connect_timeout=10) as db:
    # The same SQL can be run directly in the Neon SQL editor.
    db.execute(Path(__file__).with_suffix('.sql').read_text(encoding='utf-8'))
print('PostgreSQL tables initialized.')
