from __future__ import annotations

import json
import hashlib
import logging
import os

from django.http import HttpResponse
from django.http import JsonResponse
from django.core.cache import cache

logger = logging.getLogger("database")


class ApiSecurityMiddleware:
    """Aplica límites de uso y registra respuestas sospechosas de la API."""

    EXCLUDED_PATHS = {
        "/database/api/health/",
        "/database/api/auth/login/",
    }

    def __init__(self, get_response):
        self.get_response = get_response
        self.window_seconds = int(os.environ.get("API_RATE_LIMIT_WINDOW", "300"))
        self.read_limit = int(os.environ.get("API_RATE_LIMIT_READS", "600"))
        self.write_limit = int(os.environ.get("API_RATE_LIMIT_WRITES", "180"))

    def __call__(self, request):
        if request.path.startswith("/database/api/") and request.path not in self.EXCLUDED_PATHS:
            response = self._check_rate_limit(request)
            if response is not None:
                return response
        elif request.path == "/admin/login/" and request.method == "POST":
            response = self._check_rate_limit(request, category_override="admin-login", limit_override=10)
            if response is not None:
                return response

        response = self.get_response(request)
        if request.path.startswith("/database/api/"):
            response.setdefault("Cache-Control", "no-store")
            response.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
            if response.status_code in {401, 403, 429}:
                logger.warning(
                    "Evento de seguridad API status=%s method=%s path=%s actor=%s",
                    response.status_code,
                    request.method,
                    request.path,
                    request.user.pk if request.user.is_authenticated else "anonimo",
                )
        return response

    def _check_rate_limit(self, request, category_override=None, limit_override=None):
        actor = (
            f"user:{request.user.pk}"
            if request.user.is_authenticated
            else f"ip:{request.META.get('REMOTE_ADDR', 'unknown')}"
        )
        category = category_override or ("read" if request.method in {"GET", "HEAD", "OPTIONS"} else "write")
        limit = limit_override or (self.read_limit if category == "read" else self.write_limit)
        identity = hashlib.sha256(actor.encode("utf-8")).hexdigest()[:24]
        key = f"api-rate:{category}:{identity}"
        if cache.add(key, 1, timeout=self.window_seconds):
            count = 1
        else:
            try:
                count = cache.incr(key)
            except ValueError:
                cache.set(key, 1, timeout=self.window_seconds)
                count = 1
        if count <= limit:
            return None
        logger.warning("Rate limit excedido category=%s actor=%s", category, identity)
        response = JsonResponse(
            {"error": "Demasiadas solicitudes. Espere unos minutos e intente nuevamente."},
            status=429,
        )
        response["Retry-After"] = str(self.window_seconds)
        response["Cache-Control"] = "no-store"
        return response


class ApiAuthenticationMiddleware:
    """Requiere sesión para las rutas privadas de la API local."""

    PUBLIC_PATHS = {
        "/database/api/auth/login/",
        "/database/api/auth/logout/",
        "/database/api/auth/sesion/",
        "/database/api/health/",
    }

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/database/api/") and request.path not in self.PUBLIC_PATHS:
            if not request.user.is_authenticated:
                logger.warning("API no autorizada: %s", request.path)
                return JsonResponse({"error": "Autenticación requerida."}, status=401)
        return self.get_response(request)
