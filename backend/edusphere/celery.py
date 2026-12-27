import os

from celery import Celery

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'edusphere.settings')

app = Celery('edusphere')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()

# Periodic schedules: absence window checks, failed-notification retries,
# subscription renewal reminders and nightly database backups.
app.conf.beat_schedule = {
    'retry-failed-notifications': {
        'task': 'apps.core.tasks.retry_failed_notifications',
        'schedule': 60.0,
    },
    'subscription-renewal-reminders': {
        'task': 'apps.core.tasks.subscription_renewal_reminders',
        'schedule': 3600.0 * 6,
    },
}
