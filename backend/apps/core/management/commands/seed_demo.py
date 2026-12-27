"""Seed only a superadmin user.

Usage:
    python manage.py seed_demo

Deletes all existing demo data and users, and creates only one superadmin
with email superradmin@gmail.com and password superadmin@2003.
Safe to re-run.
"""
from django.core.management.base import BaseCommand
from django.db import transaction


class Command(BaseCommand):
    help = 'Reset database and create only a superadmin user.'

    @transaction.atomic
    def handle(self, *args, **options):
        # Delete all existing demo data and users in reverse dependency order
        from apps.core.models import (
            AuditLog, Bus, College, Department, ParentLink,
            ScanRecord, Student, Teacher, TransportAttendance,
            Trip, Route, RouteStop, FeeTransaction, Notification,
            User, Role,
        )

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

        # Create only the single superadmin
        superadmin = User.objects.create_superuser(
            email='superradmin@gmail.com',
            password='superadmin@2003',
            name='Super Admin',
            role=Role.SUPERADMIN,
            title='Platform Owner',
        )

        self.stdout.write(self.style.SUCCESS(
            f'Superadmin created: {superadmin.email}'
        ))
