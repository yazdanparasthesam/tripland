"""Tests for backend selection and the PostgreSQL quota contract without secrets."""
import os
import sys
from pathlib import Path
import unittest
from contextlib import contextmanager
from unittest.mock import patch

import django
from django.test import RequestFactory
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()
from app import accounts, ratelimit


class PostgreSQLStorageTests(unittest.TestCase):
    def test_postgres_selection_and_parameter_adapter(self):
        class DB:
            def execute(self, sql, params):
                self.query = (sql, params)
                return 'result'
        db = DB()
        with patch.dict(os.environ, {'DATABASE_URL': 'postgresql://example/test'}):
            self.assertTrue(accounts.postgres_enabled())
            self.assertEqual(accounts.PostgresConnection(db).execute('SELECT ? WHERE id = ?', (1, 2)), 'result')
            self.assertEqual(db.query, ('SELECT %s WHERE id = %s', (1, 2)))

    def test_postgres_quota_uses_atomic_upsert_and_fails_closed(self):
        class DB:
            def execute(self, query, params):
                self.query = query
                self.params = params
                return self
            def fetchone(self):
                return {'count': 11}
        db = DB()
        @contextmanager
        def connect():
            yield db
        request = RequestFactory().post('/api/auth/login')
        with patch.object(accounts, 'postgres_enabled', return_value=True), patch.object(accounts, 'connect', connect):
            self.assertFalse(ratelimit.allowed(request))
            self.assertIn('ON CONFLICT', db.query)
            self.assertIn('RETURNING count', db.query)
        @contextmanager
        def broken():
            raise OSError('unavailable')
            yield
        with patch.object(accounts, 'postgres_enabled', return_value=True), patch.object(accounts, 'connect', broken):
            self.assertIsNone(ratelimit.allowed(request))
