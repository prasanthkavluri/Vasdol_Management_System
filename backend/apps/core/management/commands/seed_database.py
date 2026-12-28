"""Create the platform Super Admin account in the configured database.

Run:  python manage.py seed_database
Optional environment variables: SEED_SUPERADMIN_EMAIL, SEED_SUPERADMIN_PASSWORD.
The command is safe to run again: an existing account is not recreated.
"""
import os

from django.core.management.base import BaseCommand

from apps.core.models import Role, User

DEFAULT_EMAIL = 'superradmin@gmail.com'
DEFAULT_PASSWORD = 'superadmin@2003'


class Command(BaseCommand):
    help = 'Create the platform Super Admin account if it does not exist.'

    def handle(self, *args, **options):
        email = os.environ.get('SEED_SUPERADMIN_EMAIL', DEFAULT_EMAIL).strip().lower()
        password = os.environ.get('SEED_SUPERADMIN_PASSWORD', DEFAULT_PASSWORD)
        user = User.objects.filter(email=email).first()
        if user is not None:
            self.stdout.write(f'Super Admin already exists: {email}')
            return
        user = User(record_key='super-1', email=email, name='Super Admin', role=Role.SUPERADMIN, title='Platform Owner')
        user.is_staff = True
        user.is_superuser = True
        user.set_password(password)
        user.save()
        self.stdout.write(self.style.SUCCESS(f'Super Admin created: {email}'))
