from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import (
    AuditLog, Bus, College, Department, FeeTransaction, Notification, ParentLink,
    Route, RouteStop, ScanRecord, Student, Teacher, TransportAttendance, Trip, User,
)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ('email',)
    list_display = ('email', 'name', 'role', 'college', 'is_active')
    list_filter = ('role', 'college', 'is_active')
    search_fields = ('email', 'name')
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        ('Profile', {'fields': ('name', 'role', 'college', 'phone', 'avatar', 'title', 'department', 'assigned_classes')}),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        ('Dates', {'fields': ('last_login', 'date_joined')}),
    )
    add_fieldsets = (
        (None, {'classes': ('wide',), 'fields': ('email', 'name', 'role', 'college', 'password1', 'password2')}),
    )


@admin.register(College)
class CollegeAdmin(admin.ModelAdmin):
    list_display = ('name', 'code', 'plan', 'status', 'verified', 'renewal_at')
    list_filter = ('plan', 'status', 'verified')
    search_fields = ('name', 'code', 'city')


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ('student_id', 'name', 'college', 'class_name', 'department', 'bus', 'risk')
    list_filter = ('college', 'department', 'class_name', 'risk')
    search_fields = ('student_id', 'name', 'roll_no')
    exclude = ('qr_token',)


@admin.register(Bus)
class BusAdmin(admin.ModelAdmin):
    list_display = ('bus_id', 'reg_no', 'college', 'driver', 'status', 'gps_enabled')
    list_filter = ('college', 'status')


@admin.register(Trip)
class TripAdmin(admin.ModelAdmin):
    list_display = ('id', 'bus', 'route', 'driver', 'date', 'status', 'current_stop_index')
    list_filter = ('college', 'status', 'date')


admin.site.register(Department)
admin.site.register(Teacher)
admin.site.register(ParentLink)
admin.site.register(Route)
admin.site.register(RouteStop)
admin.site.register(TransportAttendance)
admin.site.register(ScanRecord)
admin.site.register(Notification)
admin.site.register(FeeTransaction)
admin.site.register(AuditLog)
