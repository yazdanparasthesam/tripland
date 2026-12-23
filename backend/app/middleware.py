"""Protect public API writes and limit abuse in a single-instance deployment."""
from urllib.parse import urlsplit

from django.conf import settings
from django.core.exceptions import RequestDataTooBig
from django.http import JsonResponse

from .ratelimit import allowed, LIMITS


class JsonWriteProtection:
    """Reject untrusted origins and oversized writes, then apply local quotas."""
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith('/api/') and request.method in {'POST', 'PUT', 'PATCH', 'DELETE'}:
            if request.headers.get('sec-fetch-site') == 'cross-site':
                return JsonResponse({'detail': 'Cross-site request rejected'}, status=403)
            if request.content_type != 'application/json':
                return JsonResponse({'detail': 'JSON required'}, status=415)
            origin = request.headers.get('origin')
            if origin:
                try:
                    parsed = urlsplit(origin)
                    valid = parsed.scheme in ('https', 'http') and parsed.netloc and not parsed.path and not parsed.query and not parsed.fragment and not parsed.username
                except ValueError:
                    return JsonResponse({'detail': 'Origin rejected'}, status=403)
                if not valid or (settings.TRUSTED_WRITE_ORIGINS and origin not in settings.TRUSTED_WRITE_ORIGINS):
                    return JsonResponse({'detail': 'Origin rejected'}, status=403)
                if not settings.TRUSTED_WRITE_ORIGINS and parsed.netloc != request.get_host():
                    return JsonResponse({'detail': 'Origin rejected'}, status=403)
            elif settings.TRIPLAND_PUBLIC_MODE:
                return JsonResponse({'detail': 'Origin required'}, status=403)
            try:
                if len(request.body) > 16384:
                    return JsonResponse({'detail': 'Request too large'}, status=413)
            except RequestDataTooBig:
                return JsonResponse({'detail': 'Request too large'}, status=413)
            quota = allowed(request)
            if quota is None:
                return JsonResponse({'detail': 'Rate limit storage unavailable'}, status=503)
            if not quota:
                response = JsonResponse({'detail': 'Too many requests'}, status=429)
                response['Retry-After'] = str(LIMITS.get(request.path, (0, 60))[1])
                return response
        response = self.get_response(request)
        if request.path.startswith('/api/'):
            response['Cache-Control'] = 'no-store'
        return response
