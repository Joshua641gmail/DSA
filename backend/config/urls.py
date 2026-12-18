from django.http import JsonResponse
from django.urls import path
def health(request): return JsonResponse({"status":"ok","project":"Luganda Voice Intelligence"})
urlpatterns=[path("api/health/",health)]
