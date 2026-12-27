from django.urls import path

from . import consumers

websocket_urlpatterns = [
    # Live fleet positions and boarding events, scoped to one college.
    path('ws/transport/<str:college_id>/', consumers.TransportConsumer.as_asgi()),
    # Personal notification stream for the signed-in user.
    path('ws/notifications/<str:college_id>/', consumers.NotificationConsumer.as_asgi()),
]
