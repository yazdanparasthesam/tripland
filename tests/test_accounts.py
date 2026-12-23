"""Account lifecycle tests using an isolated copy of the legacy SQLite schema."""
import os
from pathlib import Path
import sys
import tempfile
import unittest

import django
from django.test import Client, override_settings

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()
from app import accounts


class AccountTests(unittest.TestCase):
    """Check signup, session rotation, preferences and browser-write protections."""
    def setUp(self):
        """Point account storage at a temporary database for test isolation."""
        self.dir = tempfile.TemporaryDirectory()
        self.previous = accounts.DB_PATH
        accounts.DB_PATH = str(Path(self.dir.name) / 'test.sqlite3')
        self.client = Client()

    def tearDown(self):
        """Restore the configured database path and delete test data."""
        accounts.DB_PATH = self.previous
        self.dir.cleanup()

    def test_signup_settings_logout_login(self):
        """An account can register, update its theme, logout and log back in."""
        data = {'name': 'مسافر', 'email': 'test@example.com', 'password': 'long-pass-123'}
        response = self.client.post('/api/auth/signup', data, content_type='application/json')
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.cookies['tripland_session']['httponly'])
        self.assertEqual(self.client.get('/api/auth/me').json()['email'], data['email'])
        self.assertEqual(self.client.post('/api/auth/signup', data, content_type='application/json').status_code, 409)
        self.assertEqual(self.client.patch('/api/auth/settings', {'name': 'علی', 'theme': 'dark'}, content_type='application/json').json()['theme'], 'dark')
        self.assertEqual(self.client.post('/api/auth/logout', {}, content_type='application/json').status_code, 204)
        self.assertEqual(self.client.get('/api/auth/me').status_code, 401)
        self.assertEqual(self.client.post('/api/auth/login', {'email':data['email'], 'password':'wrong-pass'}, content_type='application/json').status_code, 401)
        self.assertEqual(self.client.post('/api/auth/login', {'email':data['email'], 'password':data['password']}, content_type='application/json').json()['name'], 'علی')
        self.assertEqual(self.client.get('/api/auth/me').json()['theme'], 'dark')

    @override_settings(TRIPLAND_PUBLIC_MODE=True, TRUSTED_WRITE_ORIGINS=('https://tripland.example',))
    def test_public_write_origin_required_and_exact(self):
        payload = {'email': 'x@example.com', 'password': '12345678'}
        self.assertEqual(self.client.post('/api/auth/login', payload, content_type='application/json').status_code, 403)
        self.assertEqual(self.client.post('/api/auth/login', payload, content_type='application/json', HTTP_ORIGIN='https://tripland.example.attacker.invalid').status_code, 403)
        self.assertEqual(self.client.post('/api/auth/login', payload, content_type='application/json', HTTP_ORIGIN='https://tripland.example').status_code, 401)

    def test_login_quota_is_shared_despite_spoofed_forwarded_ip(self):
        payload = {'email': 'missing@example.com', 'password': 'wrongpassword'}
        for i in range(10):
            result = self.client.post('/api/auth/login', payload, content_type='application/json', HTTP_X_FORWARDED_FOR=f'192.0.2.{i}')
            self.assertEqual(result.status_code, 401)
        result = self.client.post('/api/auth/login', payload, content_type='application/json', HTTP_X_FORWARDED_FOR='192.0.2.200')
        self.assertEqual(result.status_code, 429)

    def test_rejects_oversized_json(self):
        result = self.client.post('/api/auth/login', '{"x":"' + 'a' * 20000 + '"}', content_type='application/json')
        self.assertEqual(result.status_code, 413)

    def test_anonymous_cannot_change_settings_and_cross_site_rejected(self):
        """Anonymous settings changes and cross-site writes are rejected."""
        self.assertEqual(self.client.patch('/api/auth/settings', {'name':'x','theme':'dark'}, content_type='application/json').status_code, 401)
        self.assertEqual(self.client.post('/api/auth/login', {'email':'a@b.com','password':'12345678'}, content_type='application/json', HTTP_SEC_FETCH_SITE='cross-site').status_code, 403)
        self.assertEqual(self.client.post('/api/auth/logout').status_code, 415)
