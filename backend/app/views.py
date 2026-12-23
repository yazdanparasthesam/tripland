"""Django HTTP endpoints for accounts, chat, routing and the built frontend."""
import hmac
import json
import math
import os
from pathlib import Path
import secrets

import httpx
from django.http import HttpResponse, JsonResponse
from django.views.decorators.http import require_GET, require_POST, require_http_methods
from django.views.static import serve

from . import accounts, assistant

FRONTEND_DIST = Path(__file__).resolve().parents[2] / 'frontend' / 'dist'


def json_body(request):
    """Parse a JSON object from a request or return None for malformed input."""
    try:
        if len(request.body) > 16384:
            return None
        data = json.loads(request.body)
        return data if isinstance(data, dict) else None
    except (ValueError, UnicodeDecodeError):
        return None


def error(message, status):
    """Build the API's consistent JSON error response."""
    return JsonResponse({'detail': message}, status=status)


@require_GET
def health(request):
    """Report whether the Django API process is responding."""
    return JsonResponse({'status': 'ok', 'service': 'backend'})


@require_POST
def chat(request):
    """Validate a chat message and forward it to the internal AI service."""
    data = json_body(request)
    if not data or not isinstance(data.get('destination'), str) or not 1 <= len(data['destination']) <= 100 or not isinstance(data.get('message'), str) or not 1 <= len(data['message']) <= 2000:
        return error('Invalid request', 422)
    if os.environ.get('AI_SERVICE_MODE') == 'inline':
        try:
            return JsonResponse(assistant.reply(data['destination'], data['message']))
        except assistant.ProviderError as exc:
            return error(str(exc), 503)
    url = os.environ.get('AI_SERVICE_URL', 'http://127.0.0.1:8001').rstrip('/')
    try:
        response = httpx.post(f'{url}/chat', json={'destination': data['destination'], 'message': data['message']}, timeout=30.0)
        if response.status_code == 503:
            try:
                detail = response.json().get('detail')
            except (ValueError, AttributeError):
                detail = None
            allowed = {'provider_rejected', 'provider_rate_limited', 'provider_unreachable', 'provider_unavailable'}
            return JsonResponse({'detail': detail if detail in allowed else 'ai_service_unavailable'}, status=503)
        response.raise_for_status()
        result = response.json()
        if not isinstance(result, dict) or not isinstance(result.get('reply'), str) or not isinstance(result.get('mode'), str):
            raise ValueError('Invalid AI response')
        return JsonResponse({'reply': result['reply'], 'mode': result['mode']})
    except (httpx.HTTPError, ValueError, TypeError):
        return error('ai_service_unavailable', 503)


def coordinates(value):
    """Validate an Iran-area latitude/longitude object and return a numeric pair."""
    if not isinstance(value, dict):
        return None
    lat, lng = value.get('lat'), value.get('lng')
    if isinstance(lat, bool) or isinstance(lng, bool) or not isinstance(lat, (int, float)) or not isinstance(lng, (int, float)):
        return None
    if not (math.isfinite(lat) and math.isfinite(lng) and 24 <= lat <= 41 and 44 <= lng <= 64):
        return None
    return lat, lng


@require_POST
def route(request):
    """Fetch a car route from Neshan and return its geometry and guidance."""
    data = json_body(request)
    origin = coordinates(data.get('origin')) if data else None
    destination = coordinates(data.get('destination')) if data else None
    if not origin or not destination or origin == destination:
        return error('Invalid coordinates', 422)
    key = os.environ.get('NESHAN_API_KEY')
    if not key:
        return error('Neshan routing key is not configured', 503)
    params = {'type': 'car', 'origin': f'{origin[0]},{origin[1]}', 'destination': f'{destination[0]},{destination[1]}'}
    try:
        response = httpx.get('https://api.neshan.org/v4/direction', params=params, headers={'Api-Key': key}, timeout=15.0)
        response.raise_for_status()
        routes = response.json().get('routes', [])
        if not routes or not routes[0].get('legs'):
            return error('No route found', 404)
        legs = routes[0]['legs']
        return JsonResponse({
            'distance_m': sum(leg['distance']['value'] for leg in legs),
            'duration_s': sum(leg['duration']['value'] for leg in legs),
            'polylines': [step['polyline'] for leg in legs for step in leg.get('steps', []) if step.get('polyline')] or ([routes[0]['overview_polyline']['points']] if isinstance(routes[0].get('overview_polyline'), dict) and routes[0]['overview_polyline'].get('points') else []),
            'instructions': [step['instruction'] for leg in legs for step in leg.get('steps', []) if step.get('instruction')],
        })
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError, IndexError):
        return error('Neshan routing is unavailable', 502)


# Fixed queries avoid exposing a general-purpose arbitrary Neshan proxy.
TRAVEL_SEARCH_TERMS = {
    'تاریخی': 'موزه', 'طبیعت‌گردی': 'پارک جنگلی',
    'ماجراجویی': 'طبیعت گردی', 'غذا و کافه': 'رستوران', 'شکم‌چرانی': 'رستوران',
    'فرهنگی و هنری': 'گالری', 'زیارتی': 'زیارتگاه',
    'خانوادگی': 'پارک', 'خرید و بازار': 'بازار',
}


@require_POST
def trip_places(request):
    """Search Neshan for nearby places matching a supported travel style."""
    data = json_body(request) or {}
    center = coordinates(data.get('center'))
    style = data.get('style')
    if not center or not isinstance(style, str) or style not in TRAVEL_SEARCH_TERMS:
        return error('Invalid search parameters', 422)
    key = os.environ.get('NESHAN_API_KEY')
    if not key:
        return error('Neshan search key is not configured', 503)
    query = {'term': TRAVEL_SEARCH_TERMS[style], 'center': {'latitude': center[0], 'longitude': center[1]}}
    try:
        response = httpx.get('https://api.neshan.org/v3/search', params={'q': json.dumps(query, ensure_ascii=False)}, headers={'Api-Key': key}, timeout=15.0)
        response.raise_for_status()
        items = response.json()['items']
        if not isinstance(items, list):
            raise ValueError('Invalid Neshan search result')
        results, seen = [], set()
        for item in items[:30]:
            if not isinstance(item, dict) or item.get('category') != 'place':
                continue
            if style == 'شکم‌چرانی':
                item_type = item.get('type', '')
                title_text = item.get('title', '')
                if not isinstance(item_type, str) or not isinstance(title_text, str):
                    continue
                normalized_type = item_type.lower()
                food_types = {'restaurant', 'fast_food', 'food_court', 'cafe'}
                if normalized_type in {'bank', 'pharmacy', 'police', 'hospital', 'school', 'gas_station'}:
                    continue
                if normalized_type not in food_types and not any(term in title_text for term in ('رستوران', 'غذاخوری', 'کبابی', 'فست فود', 'فست‌فود', 'کافه')):
                    continue
            loc = item.get('location')
            point = coordinates({'lat': loc.get('y'), 'lng': loc.get('x')}) if isinstance(loc, dict) else None
            title = item.get('title')
            if not point or not isinstance(title, str) or not title.strip():
                continue
            # Search is proximity-ranked but can include far-away results.
            lat1, lat2 = math.radians(center[0]), math.radians(point[0])
            dlat, dlng = lat2 - lat1, math.radians(point[1] - center[1])
            a = math.sin(dlat/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin(dlng/2)**2
            if 12742 * math.asin(min(1, math.sqrt(a))) > 50:
                continue
            identity = (title.strip(), round(point[0], 5), round(point[1], 5))
            if identity in seen:
                continue
            seen.add(identity)
            address = item.get('address')
            results.append({'title': title.strip()[:200], 'address': address[:300] if isinstance(address, str) else '', 'lat': point[0], 'lng': point[1]})
        return JsonResponse({'places': results})
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        return error('Neshan search is unavailable', 502)


@require_POST
def signup(request):
    """Create an account using the legacy schema and issue a new session."""
    fields = accounts.valid_credentials(json_body(request) or {}, signup=True)
    if not fields:
        return error('Invalid input', 422)
    email, password, name = fields
    salt = secrets.token_hex(16)
    password_hash = accounts.derive(password, salt)
    try:
        with accounts.connect() as db:
            cursor = db.execute('INSERT INTO users (email, name, salt, password_hash) VALUES (?, ?, ?, ?) RETURNING id', (email, name, salt, password_hash))
            user_id = cursor.fetchone()['id']
            response = JsonResponse(accounts.public_user(db, user_id), status=201)
            accounts.create_session(request, response, db, user_id)
            return response
    except accounts.integrity_errors():
        return error('Email is already registered', 409)


@require_POST
def login(request):
    """Verify credentials using scrypt and rotate the user's session."""
    fields = accounts.valid_credentials(json_body(request) or {})
    if not fields:
        return error('Invalid input', 422)
    email, password, _ = fields
    with accounts.connect() as db:
        user = db.execute('SELECT * FROM users WHERE email = ?', (email,)).fetchone()
        candidate = accounts.derive(password, user['salt'] if user else '00' * 16)
        if not user or not hmac.compare_digest(candidate, user['password_hash']):
            return error('Invalid email or password', 401)
        response = JsonResponse(accounts.public_user(db, user['id']))
        accounts.create_session(request, response, db, user['id'])
        return response


@require_GET
def me(request):
    """Return the public account associated with the active session."""
    with accounts.connect() as db:
        user = accounts.current_user(request, db)
        return JsonResponse(user) if user else error('Not signed in', 401)


@require_http_methods(['PATCH'])
def settings(request):
    """Update the authenticated user's display name and theme preference."""
    data = json_body(request)
    if not data or not isinstance(data.get('name'), str) or not 1 <= len(data['name'].strip()) <= 80 or data.get('theme') not in ('light', 'dark', 'system'):
        return error('Invalid input', 422)
    with accounts.connect() as db:
        user = accounts.current_user(request, db)
        if not user:
            return error('Not signed in', 401)
        db.execute('UPDATE users SET name = ?, theme = ? WHERE id = ?', (data['name'].strip(), data['theme'], user['id']))
        return JsonResponse(accounts.public_user(db, user['id']))


@require_POST
def logout(request):
    """Revoke the current server-side session and clear its browser cookie."""
    with accounts.connect() as db:
        token = request.COOKIES.get('tripland_session')
        if token and len(token) <= 128:
            db.execute('DELETE FROM sessions WHERE token_hash = ?', (accounts.digest(token),))
    response = HttpResponse(status=204)
    response.delete_cookie('tripland_session', path='/', samesite='Strict')
    return response


@require_GET
def frontend(request, asset):
    """Serve the built frontend or an asset without exposing files outside dist."""
    return serve(request, asset or 'index.html', document_root=FRONTEND_DIST)
