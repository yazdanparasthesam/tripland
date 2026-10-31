"""Map stable API endpoints and the built frontend to Django views."""
from django.urls import path, re_path
from app import views

urlpatterns = [
    path('api/health', views.health),
    path('api/chat', views.chat),
    path('api/route', views.route),
    path('api/trip-places', views.trip_places),
    path('api/auth/signup', views.signup),
    path('api/auth/login', views.login),
    path('api/auth/me', views.me),
    path('api/auth/settings', views.settings),
    path('api/auth/logout', views.logout),
    re_path(r'^(?!api(?:/|$))(?P<asset>.*)$', views.frontend),
]
