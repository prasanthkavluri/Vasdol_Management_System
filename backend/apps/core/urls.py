from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import portal_views, views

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
    path('health/', views.health_check, name='health'),
    path('auth/login/', views.LoginView.as_view(), name='login'),
    path('auth/refresh/', views.RefreshView.as_view(), name='refresh'),
    path('auth/me/', views.me, name='me'),
    path('transport/scan/', views.ScanView.as_view(), name='scan'),
    path('transport/absence/', views.report_planned_absence, name='planned-absence'),
    path('transport/gps/', views.gps_ingest, name='gps-ingest'),
    path('transport/summary/', views.transport_summary, name='transport-summary'),
    path('payments/razorpay/webhook/', views.razorpay_webhook, name='razorpay-webhook'),

    # ---- API used by the Vasdol EduSphere web app (all data in SQLite) ----
    path('app/bootstrap/', portal_views.app_bootstrap, name='app-bootstrap'),
    path('app/students/', portal_views.app_students, name='app-students'),
    path('app/students/<str:key>/', portal_views.app_student_detail, name='app-student-detail'),
    path('app/users/', portal_views.app_users, name='app-users'),
    path('app/users/<str:key>/', portal_views.app_user_detail, name='app-user-detail'),
    path('app/teachers/', portal_views.app_teachers, name='app-teachers'),
    path('app/teachers/<str:key>/', portal_views.app_teacher_detail, name='app-teacher-detail'),
    path('app/departments/', portal_views.app_departments, name='app-departments'),
    path('app/departments/<str:key>/', portal_views.app_department_detail, name='app-department-detail'),
    path('app/schools/', portal_views.app_schools_create, name='app-schools-create'),
    path('app/schools/list/', portal_views.app_schools, name='app-schools'),
    path('app/schools/<str:key>/', portal_views.app_school_detail, name='app-school-detail'),
    path('app/buses/', portal_views.app_buses, name='app-buses'),
    path('app/buses/<str:key>/', portal_views.app_bus_detail, name='app-bus-detail'),
    path('app/routes/', portal_views.app_routes, name='app-routes'),
    path('app/routes/<str:key>/', portal_views.app_route_detail, name='app-route-detail'),
    path('app/drivers/', portal_views.app_drivers, name='app-drivers'),
    path('app/drivers/<str:key>/', portal_views.app_driver_detail, name='app-driver-detail'),
    path('app/fees/', portal_views.app_fees, name='app-fees'),
    path('app/fees/<str:key>/', portal_views.app_fee_detail, name='app-fee-detail'),
    path('app/notifications/', portal_views.app_notifications, name='app-notifications'),
    path('app/notifications/read-all/', portal_views.app_notifications_read_all, name='app-notifications-read-all'),
    path('app/notifications/<str:key>/', portal_views.app_notification_detail, name='app-notification-detail'),
    path('app/records/<str:collection>/', portal_views.app_records, name='app-records'),
    path('app/records/<str:collection>/<str:key>/', portal_views.app_record_detail, name='app-record-detail'),

    path('', include(router.urls)),
]
