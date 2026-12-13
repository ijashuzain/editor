from django.urls import path

from analytics.urls import admin_urls, event_urls
from editing import views
from feedback import views as feedback_views

urlpatterns = [
    path("api/health", views.health),
    path("api/replace-text", views.replace_text),
    path("api/compress", views.compress),
    path("api/prepare", views.prepare),
    path("api/fonts", views.fonts),
    path("api/fonts/file", views.font_file),
    path("api/fonts/match", views.font_match),
    path("api/feedback", feedback_views.feedback),
    *event_urls,
    *admin_urls,
]
