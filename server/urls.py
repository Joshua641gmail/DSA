from django.conf import settings
from django.http import HttpResponse
from django.urls import path
from api import views as v

def app(request):
    return HttpResponse((settings.BASE_DIR / "web/dist/index.html").read_text())

urlpatterns = [path("api/state", v.state), path("api/plan", v.plan), path("api/courses", v.courses),
    path("api/courses/<int:pk>", v.course), path("api/sessions", v.session), path("api/review", v.review), path("api/group", v.group), path("api/export", v.export), path("api/account", v.account), path("", app)]
