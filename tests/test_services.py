"""Exercise the Django gateway and deterministic AI service without live providers."""
import importlib.util
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

import django
from django.test import Client
from fastapi.testclient import TestClient
import httpx

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()
from app import views


def load_ai():
    """Load the independently deployed AI service for in-process tests."""
    spec = importlib.util.spec_from_file_location('ai_service', ROOT / 'ai-service/app/main.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


ai = load_ai()


class ServiceTests(unittest.TestCase):
    """Check request validation, dependency failures and route transformation."""
    def setUp(self):
        """Create a fresh Django test client for each gateway test."""
        self.client = Client()

    def test_graph_returns_demo_response(self):
        """The graph uses the correct seeded destination and discloses demo mode."""
        with patch.dict(os.environ, {'GROQ_API_KEY': ''}):
            response = TestClient(ai.app).post('/chat', json={'destination': 'شیراز', 'message': 'کجا بروم؟'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['mode'], 'demo')
        self.assertIn('حافظیه', response.json()['reply'])

    def test_optional_groq_chat_and_error(self):
        """An optional key uses the fixed Groq endpoint without exposing it to clients."""
        provider = httpx.Response(200, json={'choices': [{'message': {'content': 'سفر خوبی داشته باشید'}}]}, request=httpx.Request('POST', 'https://api.groq.com/openai/v1/chat/completions'))
        with patch.dict(os.environ, {'GROQ_API_KEY': 'secret-test', 'GROQ_MODEL': 'test-model'}), patch.object(ai.httpx, 'post', return_value=provider) as post:
            response = TestClient(ai.app).post('/chat', json={'destination': 'زاهدان', 'message': 'کجا بروم؟'})
        self.assertEqual(response.json(), {'reply': 'سفر خوبی داشته باشید', 'mode': 'llm'})
        self.assertEqual(post.call_args.args[0], 'https://api.groq.com/openai/v1/chat/completions')
        self.assertEqual(post.call_args.kwargs['json']['model'], 'test-model')
        self.assertNotIn('secret-test', response.text)
        with patch.dict(os.environ, {'GROQ_API_KEY': 'secret-test'}), patch.object(ai.httpx, 'post', side_effect=httpx.ConnectError('offline')):
            response = TestClient(ai.app).post('/chat', json={'destination': 'زاهدان', 'message': 'سلام'})
        self.assertEqual(response.status_code, 503)
        self.assertNotIn('secret-test', response.text)

    def test_validation(self):
        """Both public and AI endpoints reject empty destinations."""
        self.assertEqual(TestClient(ai.app).post('/chat', json={'destination': '', 'message': 'hello'}).status_code, 422)
        self.assertEqual(self.client.post('/api/chat', {'destination': '', 'message': 'hello'}, content_type='application/json').status_code, 422)

    def test_backend_handles_ai_outage(self):
        """An unreachable AI service is returned as a 503 rather than an exception."""
        with patch.object(views.httpx, 'post', side_effect=httpx.ConnectError('offline')):
            response = self.client.post('/api/chat', {'destination': 'اصفهان', 'message': 'سلام'}, content_type='application/json')
        self.assertEqual(response.status_code, 503)

    def test_route_requires_key_and_validates_coordinates(self):
        """Routing validates coordinates and fails clearly without a Neshan key."""
        payload = {'origin': {'lat': 35.6892, 'lng': 51.389}, 'destination': {'lat': 32.6546, 'lng': 51.668}}
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(self.client.post('/api/route', payload, content_type='application/json').status_code, 503)
        payload['origin']['lat'] = 100
        self.assertEqual(self.client.post('/api/route', payload, content_type='application/json').status_code, 422)

    def test_trip_search_validates_and_maps_nearby_places(self):
        """Use the documented search endpoint and ignore distant or non-place results."""
        items = [
            {'title': 'موزه', 'category': 'place', 'address': 'نشانی', 'location': {'x': 51.4, 'y': 35.7}},
            {'title': 'دور', 'category': 'place', 'location': {'x': 59.6, 'y': 36.3}},
            {'title': 'خیابان', 'category': 'municipal', 'location': {'x': 51.4, 'y': 35.7}},
        ]
        provider = httpx.Response(200, json={'items': items}, request=httpx.Request('GET', 'https://api.neshan.org/v3/search'))
        payload = {'center': {'lat': 35.7, 'lng': 51.4}, 'style': 'تاریخی'}
        with patch.dict(os.environ, {'NESHAN_API_KEY': 'test'}), patch.object(views.httpx, 'get', return_value=provider) as get:
            response = self.client.post('/api/trip-places', payload, content_type='application/json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['places'], [{'title': 'موزه', 'address': 'نشانی', 'lat': 35.7, 'lng': 51.4}])
        self.assertEqual(get.call_args.args[0], 'https://api.neshan.org/v3/search')
        payload['style'] = 'invalid'
        self.assertEqual(self.client.post('/api/trip-places', payload, content_type='application/json').status_code, 422)

    def test_food_search_excludes_unrelated_pois(self):
        """Food search accepts restaurants, not unrelated places returned by fuzzy search."""
        items = [
            {'title': 'رستوران نمونه', 'type': 'restaurant', 'category': 'place', 'location': {'x': 51.4, 'y': 35.7}},
            {'title': 'بانک رستوران', 'type': 'bank', 'category': 'place', 'location': {'x': 51.4, 'y': 35.7}},
            {'title': 'داروخانه', 'type': 'pharmacy', 'category': 'place', 'location': {'x': 51.4, 'y': 35.7}},
        ]
        provider = httpx.Response(200, json={'items': items}, request=httpx.Request('GET', 'https://api.neshan.org/v3/search'))
        payload = {'center': {'lat': 35.7, 'lng': 51.4}, 'style': 'شکم‌چرانی'}
        with patch.dict(os.environ, {'NESHAN_API_KEY': 'test'}), patch.object(views.httpx, 'get', return_value=provider):
            response = self.client.post('/api/trip-places', payload, content_type='application/json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('رستوران نمونه', [p['title'] for p in response.json()['places']])
        self.assertNotIn('داروخانه', [p['title'] for p in response.json()['places']])
        self.assertNotIn('بانک رستوران', [p['title'] for p in response.json()['places']])

    def test_trip_search_handles_outage(self):
        payload = {'center': {'lat': 35.7, 'lng': 51.4}, 'style': 'تاریخی'}
        with patch.dict(os.environ, {'NESHAN_API_KEY': 'test'}), patch.object(views.httpx, 'get', side_effect=httpx.ConnectError('offline')):
            self.assertEqual(self.client.post('/api/trip-places', payload, content_type='application/json').status_code, 502)

    def test_route_maps_provider_response(self):
        """Provider legs are converted to distance, duration and route geometry."""
        provider = httpx.Response(200, json={'routes': [{'legs': [{'distance': {'value': 1000}, 'duration': {'value': 600}, 'steps': [{'polyline': 'encoded', 'instruction': 'turn'}]}]}]}, request=httpx.Request('GET', 'https://api.neshan.org/v4/direction'))
        with patch.dict(os.environ, {'NESHAN_API_KEY': 'test'}), patch.object(views.httpx, 'get', return_value=provider):
            response = self.client.post('/api/route', {'origin': {'lat': 35, 'lng': 51}, 'destination': {'lat': 32, 'lng': 52}}, content_type='application/json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'distance_m': 1000, 'duration_s': 600, 'polylines': ['encoded'], 'instructions': ['turn']})
