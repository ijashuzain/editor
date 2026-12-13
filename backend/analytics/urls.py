from django.contrib.auth import views as auth_views
from django.urls import path

from . import views

admin_urls = [
    path("admin/", views.dashboard, name="analytics-dashboard"),
    path(
        "admin/login/",
        auth_views.LoginView.as_view(template_name="analytics/login.html"),
        name="login",
    ),
    path("admin/logout/", auth_views.LogoutView.as_view(), name="logout"),
]
event_urls = [path("api/e", views.event)]
