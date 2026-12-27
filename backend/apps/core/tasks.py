"""Celery tasks: notification delivery with retry, absence checks, renewal reminders."""
import logging

from celery import shared_task
from django.conf import settings
from django.utils import timezone

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def deliver_notification(self, notification_id):
    """Attempt push (FCM) and SMS delivery for a stored notification.

    Without credentials each channel is marked ``simulated``. Real delivery is
    attempted only when the matching settings are present, and failures are
    retried with backoff before being marked ``failed``.
    """
    from .models import Notification
    try:
        notif = Notification.objects.get(pk=notification_id)
    except Notification.DoesNotExist:
        return 'missing'
    delivery = dict(notif.delivery or {})
    changed = False

    if 'push' in notif.channels and delivery.get('push') in ('queued', 'failed', None):
        if settings.FCM_CREDENTIALS_FILE:
            try:
                _send_fcm(notif)
                delivery['push'] = 'delivered'
            except Exception as exc:  # network / credential problems
                logger.warning('FCM push failed for %s: %s', notification_id, exc)
                notif.retries += 1
                notif.delivery = delivery
                notif.save(update_fields=['delivery', 'retries'])
                if notif.retries <= self.max_retries:
                    raise self.retry(exc=exc, countdown=60 * notif.retries)
                delivery['push'] = 'failed'
        else:
            delivery['push'] = 'simulated'
        changed = True

    if 'sms' in notif.channels and delivery.get('sms') in ('queued', 'failed', None):
        if settings.SMS_PROVIDER_API_KEY:
            try:
                _send_sms(notif)
                delivery['sms'] = 'delivered'
            except Exception as exc:
                logger.warning('SMS failed for %s: %s', notification_id, exc)
                notif.retries += 1
                notif.delivery = delivery
                notif.save(update_fields=['delivery', 'retries'])
                if notif.retries <= self.max_retries:
                    raise self.retry(exc=exc, countdown=120 * notif.retries)
                delivery['sms'] = 'failed'
        else:
            delivery['sms'] = 'simulated'
        changed = True

    if changed:
        notif.delivery = delivery
        notif.save(update_fields=['delivery'])
    return delivery


def _send_fcm(notif):
    """Send a push message through Firebase Cloud Messaging (needs a service account)."""
    import firebase_admin
    from firebase_admin import credentials, messaging
    if not firebase_admin._apps:
        cred = credentials.Certificate(settings.FCM_CREDENTIALS_FILE)
        firebase_admin.initialize_app(cred)
    tokens = (notif.meta or {}).get('device_tokens', [])
    if not tokens:
        return
    messaging.send_each_for_multicast(messaging.MulticastMessage(
        notification=messaging.Notification(title=notif.title, body=notif.message),
        tokens=tokens[:500],
    ))


def _send_sms(notif):
    """Placeholder adapter: wire your provider (MSG91 / Twilio) here.

    Raises until a provider client is implemented so delivery is never reported
    as successful without a real integration.
    """
    raise NotImplementedError('SMS provider adapter not implemented; set delivery.sms to simulated until configured.')


@shared_task
def retry_failed_notifications():
    from .models import Notification
    pending = Notification.objects.filter(retries__lt=3).filter(delivery__has_key='push')[:100]
    retried = 0
    for n in pending:
        if any(v in ('queued', 'failed') for v in (n.delivery or {}).values()):
            deliver_notification.delay(n.id)
            retried += 1
    return retried


@shared_task
def run_absence_checks():
    """Periodic sweep: evaluate open trips whose pickup windows have closed."""
    from .models import Trip
    from .services import run_absence_check
    total = 0
    for trip in Trip.objects.filter(status='active').select_related('college', 'bus'):
        total += run_absence_check(trip)
    return total


@shared_task
def subscription_renewal_reminders():
    """Create in-app reminders for colleges whose subscription ends in <= 7 days."""
    from datetime import timedelta

    from .models import College, Notification, Role
    horizon = timezone.localdate() + timedelta(days=7)
    count = 0
    for college in College.objects.filter(status__in=['active', 'trial'], renewal_at__lte=horizon, renewal_at__gte=timezone.localdate()):
        _, created = Notification.objects.get_or_create(
            college=college, recipient_role=Role.ADMIN, category='system',
            dedupe_key=f'renewal:{college.id}:{college.renewal_at}',
            defaults={
                'title': 'Subscription renewal due',
                'message': f'Your {college.get_plan_display()} plan renews on {college.renewal_at:%d %b %Y}. Contact the platform team to continue without interruption.',
                'severity': 'warning', 'channels': ['in_app'], 'delivery': {'in_app': 'delivered'},
                'link': '/app/admin/subscription',
            },
        )
        count += int(created)
    return count
