from django.urls import path

from editing import views

urlpatterns = [
    path("api/health", views.health),
    path("api/replace-text", views.replace_text),
]
