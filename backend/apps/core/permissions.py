"""Role and tenant permission helpers.

Every API queryset is scoped in ``get_queryset`` via ``TenantScopedMixin``.
A user with a college can only ever touch rows carrying that college id.
Platform super admins operate on the platform tables (colleges, subscriptions)
and never read a college's operational rows.
"""
from rest_framework.permissions import BasePermission, SAFE_METHODS

from .models import Role


def user_college_id(user):
    return getattr(user, 'college_id', None)


class IsSuperAdmin(BasePermission):
    message = 'Only the platform super admin can perform this action.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == Role.SUPERADMIN)


class IsCollegeStaff(BasePermission):
    """Any authenticated non-superadmin user (admin, teacher, hod, accountant, driver)."""
    message = 'A college account is required.'

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.college_id and u.role != Role.SUPERADMIN)


class HasRole(BasePermission):
    """Check against ``view.allowed_roles`` (tuple of Role values)."""
    message = 'Your role does not have access to this resource.'

    def has_permission(self, request, view):
        allowed = getattr(view, 'allowed_roles', None)
        if not allowed:
            return True
        return bool(request.user and request.user.is_authenticated and request.user.role in allowed)


class ReadOnly(BasePermission):
    def has_permission(self, request, view):
        return request.method in SAFE_METHODS


class TenantScopedMixin:
    """Filter ``get_queryset`` to the caller's college and block cross-tenant writes.

    - Superadmins only see rows when the view explicitly opts in with
      ``platform_view = True``; otherwise they see nothing.
    - ``college`` on create is always forced to the caller's college, never
      accepted from the request body.
    - ``filter_by_role`` lets subclasses narrow further (student self, parent's
      children, driver's bus, HOD's department, teacher's classes).
    """

    platform_view = False

    def get_college_id(self):
        return user_college_id(self.request.user)

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if user.role == Role.SUPERADMIN:
            return qs if self.platform_view else qs.none()
        if self.platform_view:
            return qs.none()
        qs = qs.filter(college_id=user.college_id)
        return self.filter_by_role(qs, user)

    def filter_by_role(self, qs, user):
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        if self.platform_view:
            serializer.save()
            return
        serializer.save(college_id=user.college_id)
