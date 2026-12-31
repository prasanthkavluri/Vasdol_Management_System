"""Create the platform Super Admin account in the configured database.

Supply the password in one of two ways:

1. Environment variables (Render, Docker, scripts):
       SEED_SUPERADMIN_EMAIL=owner@example.com
       SEED_SUPERADMIN_PASSWORD=<secret>
       python manage.py seed_database
2. Interactive: pass only the email and type the password twice (hidden):
       python manage.py seed_database --email owner@example.com

Options:
    --email EMAIL    Super Admin email. Default: SEED_SUPERADMIN_EMAIL.
    --name NAME      Display name. Default: SEED_SUPERADMIN_NAME or "Super Admin".
    --if-configured  Do nothing and exit 0 when email or password is not set
                     (use this in a start command so a deploy never fails).
    --check          List the Super Admin accounts and change nothing.
    --allow-another  Create a second Super Admin when one already exists.

Safety: there is no default password. An existing account is never changed,
its password is never reset, and a duplicate account is never created.
"""
import getpass
import os
import sys
from uuid import uuid4

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from apps.core.models import Role, User

MIN_PASSWORD_HINT = 'Use at least 10 characters, not only numbers, and not similar to your email.'


class Command(BaseCommand):
    help = 'Create the platform Super Admin account safely (no default password).'

    def add_arguments(self, parser):
        parser.add_argument('--email', default=None, help='Super Admin email (default: SEED_SUPERADMIN_EMAIL).')
        parser.add_argument('--name', default=None, help='Display name (default: SEED_SUPERADMIN_NAME or "Super Admin").')
        parser.add_argument('--if-configured', action='store_true',
                            help='Exit 0 without changes when email or password is not configured.')
        parser.add_argument('--check', action='store_true', help='Only report Super Admin accounts.')
        parser.add_argument('--allow-another', action='store_true', help='Allow a second Super Admin account.')

    def handle(self, *args, **options):
        if options['check']:
            self._report_existing()
            return

        email = (options['email'] or os.environ.get('SEED_SUPERADMIN_EMAIL', '')).strip().lower()
        password = os.environ.get('SEED_SUPERADMIN_PASSWORD', '')
        name = (options['name'] or os.environ.get('SEED_SUPERADMIN_NAME', '')).strip() or 'Super Admin'
        optional = options['if_configured']

        if not email:
            if optional:
                self.stdout.write('Super Admin not configured: set SEED_SUPERADMIN_EMAIL and SEED_SUPERADMIN_PASSWORD.')
                return
            raise CommandError('An email is required. Pass --email or set SEED_SUPERADMIN_EMAIL.')
        if '@' not in email:
            raise CommandError(f'Invalid email address: {email}')

        existing = User.objects.filter(email=email).first()
        if existing is not None:
            if existing.role == Role.SUPERADMIN:
                changed = self._ensure_flags(existing)
                self.stdout.write(self.style.SUCCESS(f'Super Admin already exists: {email} (password not changed).'))
                if changed:
                    self.stdout.write('Role and permission flags were corrected for this account.')
                if not existing.is_active:
                    self.stderr.write(self.style.WARNING('This account is inactive (is_active=False). Enable it in the Django admin.'))
                return
            message = (f'The email {email} already belongs to a {existing.role} account. '
                       'It was not changed and no Super Admin was created.')
            if optional:
                self.stderr.write(self.style.WARNING(message))
                return
            raise CommandError(message)

        if not options['allow_another']:
            other = User.objects.filter(role=Role.SUPERADMIN).first()
            if other is not None:
                message = (f'A Super Admin already exists ({other.email}). Refusing to create a duplicate. '
                           'Sign in with that account, or pass --allow-another to add a second one.')
                if optional:
                    self.stderr.write(self.style.WARNING(message))
                    return
                raise CommandError(message)

        if not password:
            if optional:
                self.stdout.write('Super Admin not configured: set SEED_SUPERADMIN_PASSWORD.')
                return
            password = self._prompt_password()
        self._validate_password(password, email, name)

        user = User(
            record_key=self._record_key(),
            email=email,
            name=name,
            role=Role.SUPERADMIN,
            title='Platform Owner',
            is_staff=True,
            is_superuser=True,
            is_active=True,
        )
        user.set_password(password)
        user.save()
        self.stdout.write(self.style.SUCCESS(f'Super Admin created: {email} (id {user.pk})'))

    def _prompt_password(self):
        if not sys.stdin.isatty():
            raise CommandError('No password given. Set SEED_SUPERADMIN_PASSWORD or run the command interactively.')
        first = getpass.getpass('Super Admin password: ')
        second = getpass.getpass('Repeat the password: ')
        if first != second:
            raise CommandError('The two passwords do not match.')
        if not first:
            raise CommandError('An empty password is not allowed.')
        return first

    def _validate_password(self, password, email, name):
        try:
            validate_password(password, user=User(email=email, name=name))
        except ValidationError as exc:
            raise CommandError('Weak password: ' + ' '.join(exc.messages) + ' ' + MIN_PASSWORD_HINT) from exc

    def _ensure_flags(self, user):
        fields = []
        if user.role != Role.SUPERADMIN:
            user.role = Role.SUPERADMIN
            fields.append('role')
        if not user.is_staff:
            user.is_staff = True
            fields.append('is_staff')
        if not user.is_superuser:
            user.is_superuser = True
            fields.append('is_superuser')
        if fields:
            user.save(update_fields=fields)
        return bool(fields)

    def _record_key(self):
        if not User.objects.filter(record_key='super-1').exists():
            return 'super-1'
        return f'super-{uuid4().hex[:10]}'

    def _report_existing(self):
        admins = User.objects.filter(role=Role.SUPERADMIN).order_by('id')
        count = admins.count()
        if not count:
            self.stdout.write(self.style.WARNING('No Super Admin account exists in this database.'))
            return
        self.stdout.write(f'{count} Super Admin account(s) in this database:')
        for user in admins:
            state = 'active' if user.is_active else 'inactive'
            self.stdout.write(f'- {user.email} ({user.name}) {state} staff={user.is_staff} superuser={user.is_superuser}')
