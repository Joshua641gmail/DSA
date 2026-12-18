from django.urls import path
from .views import health, analyze, contact

urlpatterns = [
    path("health/", health, name="health"),
    path("analyze/", analyze, name="analyze"),
    path("contact/", contact, name="contact"),
]
