"""JWT authentication for Channels WebSocket connections."""
from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.middleware import BaseMiddleware
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken


@database_sync_to_async
def get_user(token):
    from django.contrib.auth import get_user_model
    try:
        access = AccessToken(token)
        user_id = access['user_id']
    except (TokenError, KeyError):
        return AnonymousUser()
    User = get_user_model()
    try:
        return User.objects.select_related('college').get(pk=user_id, is_active=True)
    except User.DoesNotExist:
        return AnonymousUser()


class JwtAuthMiddleware(BaseMiddleware):
    """Reads ``?token=<access JWT>`` from the WebSocket URL."""

    async def __call__(self, scope, receive, send):
        query = parse_qs(scope.get('query_string', b'').decode())
        token = (query.get('token') or [None])[0]
        scope['user'] = await get_user(token) if token else AnonymousUser()
        return await super().__call__(scope, receive, send)
