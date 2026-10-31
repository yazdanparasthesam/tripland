"""Protect browser-originated API mutations against cross-site form posts."""
from django.http import JsonResponse


class JsonWriteProtection:
    """Require JSON for API writes and reject requests marked cross-site by browsers.

    This development measure complements SameSite cookies; a production deployment
    needs a reviewed CSRF policy, TLS, trusted proxy configuration and rate limits.
    """
    def __init__(self, get_response):
        """Store the next callable in Django's middleware chain."""
        self.get_response = get_response

    def __call__(self, request):
        """Validate mutating API requests before calling the downstream view."""
        if request.path.startswith('/api/') and request.method in {'POST', 'PUT', 'PATCH', 'DELETE'}:
            if request.headers.get('sec-fetch-site') == 'cross-site':
                return JsonResponse({'detail': 'Cross-site request rejected'}, status=403)
            if request.content_type != 'application/json':
                return JsonResponse({'detail': 'JSON required'}, status=415)
        return self.get_response(request)
