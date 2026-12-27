"""WebSocket consumers. Each group is namespaced by college id so broadcasts
can never cross tenants, and the socket joins only the caller's own college."""
import json

from channels.generic.websocket import AsyncJsonWebsocketConsumer

from .models import Role

LIVE_ROLES = {Role.ADMIN, Role.TEACHER, Role.HOD, Role.DRIVER, Role.PARENT, Role.STUDENT}


class TenantSocketMixin:
    group_prefix = 'group'

    async def _authorise(self, college_id):
        user = self.scope.get('user')
        if not user or not getattr(user, 'is_authenticated', False):
            return False
        if user.role == Role.SUPERADMIN:
            return False
        return str(user.college_id) == str(college_id)

    async def disconnect(self, code):
        if getattr(self, 'group_name', None):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)


class TransportConsumer(TenantSocketMixin, AsyncJsonWebsocketConsumer):
    """Broadcasts bus position, trip state and boarding/drop events.

    Group: ``transport_<college_id>``. Clients receive:
      {"type": "fleet.position", "busId", "lat", "lng", "speed", "stopIndex"}
      {"type": "trip.status", "busId", "status", "tripId"}
      {"type": "attendance.event", "studentId", "status", "stop", "mode"}
    """

    async def connect(self):
        college_id = self.scope['url_route']['kwargs']['college_id']
        if not await self._authorise(college_id):
            await self.close(code=4403)
            return
        self.group_name = f'transport_{college_id}'
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        await self.send_json({'type': 'connected', 'college': str(college_id)})

    async def receive_json(self, content, **kwargs):
        # Clients do not push fleet data through this socket; GPS ingestion
        # arrives via the authenticated REST endpoint /api/transport/gps/.
        if content.get('type') == 'ping':
            await self.send_json({'type': 'pong'})

    async def fleet_event(self, event):
        await self.send_json(event['payload'])


class NotificationConsumer(TenantSocketMixin, AsyncJsonWebsocketConsumer):
    """Personal notification stream for one user within one college."""

    async def connect(self):
        college_id = self.scope['url_route']['kwargs']['college_id']
        user = self.scope.get('user')
        if not await self._authorise(college_id) or user.role not in LIVE_ROLES:
            await self.close(code=4403)
            return
        self.group_name = f'notify_{college_id}_{user.id}'
        self.college_group = f'notify_{college_id}_role_{user.role}'
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.channel_layer.group_add(self.college_group, self.channel_name)
        await self.accept()
        await self.send_json({'type': 'connected', 'role': user.role})

    async def receive_json(self, content, **kwargs):
        if content.get('type') == 'ping':
            await self.send_json({'type': 'pong'})

    async def notify_event(self, event):
        await self.send_json(event['payload'])
