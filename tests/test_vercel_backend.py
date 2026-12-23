"""Serverless behavior without live provider credentials or a Neon project."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import django
from django.test import Client

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()
from app import accounts, assistant


class ServerlessTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old_path = accounts.DB_PATH
        accounts.DB_PATH = str(Path(self.tmp.name) / 'accounts.sqlite3')
        self.client = Client()

    def tearDown(self):
        accounts.DB_PATH = self.old_path
        self.tmp.cleanup()

    def test_inline_chat_demo_and_provider_failure(self):
        payload = {'destination': 'شیراز', 'message': 'سلام'}
        with patch.dict(os.environ, {'AI_SERVICE_MODE': 'inline', 'GROQ_API_KEY': '', 'DATABASE_URL': ''}):
            response = self.client.post('/api/chat', payload, content_type='application/json')
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()['mode'], 'demo')
            self.assertIn('حافظیه', response.json()['reply'])
            with patch.object(assistant, 'reply', side_effect=assistant.ProviderError('provider_unreachable')):
                response = self.client.post('/api/chat', payload, content_type='application/json')
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.json()['detail'], 'provider_unreachable')

    def test_vercel_requires_safe_configuration(self):
        base = {**os.environ, 'PYTHONPATH': str(ROOT / 'backend'), 'VERCEL': '1', 'TRIPLAND_PUBLIC_MODE': '0', 'DATABASE_URL': '', 'AI_SERVICE_MODE': 'inline'}
        result = subprocess.run([sys.executable, '-c', 'import config.settings'], env=base, capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Vercel requires public mode and PostgreSQL', result.stderr)
        base.update({'TRIPLAND_PUBLIC_MODE': '1', 'DJANGO_DEBUG': '0', 'DJANGO_SECRET_KEY': 'x' * 40,
                     'DJANGO_ALLOWED_HOSTS': 'api.example.com', 'TRUSTED_WRITE_ORIGINS': 'https://example.com',
                     'COOKIE_SECURE': '1', 'DATABASE_URL': 'postgresql://localhost/example', 'AI_SERVICE_MODE': 'inline'})
        result = subprocess.run([sys.executable, '-c', 'import config.settings'], env=base, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        base['AI_SERVICE_MODE'] = ''
        result = subprocess.run([sys.executable, '-c', 'import config.settings'], env=base, capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('AI_SERVICE_MODE=inline', result.stderr)
