from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register('colleges', views.CollegeViewSet, basename='colleges')
router.register('platform-users', views.PlatformUserViewSet, basename='platform-users')
router.register('users', views.CollegeUserViewSet, basename='users')
router.register('departments', views.DepartmentViewSet, basename='departments')
router.register('students', views.StudentViewSet, basename='students')
router.register('parent-links', views.ParentLinkViewSet, basename='parent-links')
router.register('teachers', views.TeacherViewSet, basename='teachers')
router.register('buses', views.BusViewSet, basename='buses')
router.register('routes', views.RouteViewSet, basename='routes')
router.register('trips', views.TripViewSet, basename='trips')
router.register('attendance', views.TransportAttendanceViewSet, basename='attendance')
router.register('scans', views.ScanHistoryView, basename='scans')
router.register('notifications', views.NotificationViewSet, basename='notifications')
router.register('fees', views.FeeTransactionViewSet, basename='fees')
router.register('audit-logs', views.AuditLogViewSet, basename='audit-logs')

urlpatterns = [
    path('auth/login/', views.LoginView.as_view(), name='login'),
    path('auth/refresh/', views.RefreshView.as_view(), name='refresh'),
    path('auth/me/', views.me, name='me'),
    path('transport/scan/', views.ScanView.as_view(), name='scan'),
    path('transport/absence/', views.report_planned_absence, name='planned-absence'),
    path('transport/gps/', views.gps_ingest, name='gps-ingest'),
    path('transport/summary/', views.transport_summary, name='transport-summary'),
    path('payments/razorpay/webhook/', views.razorpay_webhook, name='razorpay-webhook'),
    path('', include(router.urls)),
]
