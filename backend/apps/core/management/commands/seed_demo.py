"""Delete all school data and create one Super Admin. DEVELOPMENT ONLY.

Usage:
    SEED_SUPERADMIN_PASSWORD=<secret> python manage.py seed_demo --force

This command deletes every user, school and record. It refuses to run when
DEBUG is off and it needs --force. The Super Admin email and password come
from SEED_SUPERADMIN_EMAIL / SEED_SUPERADMIN_PASSWORD or an interactive
prompt; there is no default password.
"""
from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction


class Command(BaseCommand):
    help = 'DANGER: delete every record and create one Super Admin (development only).'

    def add_arguments(self, parser):
        parser.add_argument('--force', action='store_true', help='Confirm that all existing data is deleted.')

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('seed_demo deletes all data. It is disabled when DJANGO_DEBUG is off.')
        if not options['force']:
            raise CommandError('seed_demo deletes all users and school records. Pass --force to continue.')

        from apps.core.models import (
            AuditLog, Bus, College, Department, FeeTransaction, GenericRecord, Notification,
            ParentLink, Route, RouteStop, ScanRecord, Student, Teacher, TransportAttendance, Trip, User,
        )

        GenericRecord.objects.all().delete()
        AuditLog.objects.all().delete()
        Notification.objects.all().delete()
        FeeTransaction.objects.all().delete()
        ScanRecord.objects.all().delete()
        TransportAttendance.objects.all().delete()
        Trip.objects.all().delete()
        Student.objects.all().delete()
        Teacher.objects.all().delete()
        ParentLink.objects.all().delete()
        RouteStop.objects.all().delete()
        Route.objects.all().delete()
        Bus.objects.all().delete()
        User.objects.all().delete()
        College.objects.all().delete()
        Department.objects.all().delete()

        call_command('seed_database')
