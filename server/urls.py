from django.conf import settings
from django.http import HttpResponse
from django.urls import path
from api import views as v

def app(request):
    return HttpResponse((settings.BASE_DIR / "web/dist/index.html").read_text())

urlpatterns = [path("api/state", v.state), path("api/plan", v.plan), path("api/courses", v.courses),
    path("api/courses/<int:pk>", v.course), path("api/sessions", v.session), path("api/review", v.review), path("api/groups", v.groups), path("api/groups/<int:pk>", v.group), path("api/notes", v.notes), path("api/export", v.export), path("api/account", v.account), path("api/reading", v.reading), path("api/courses/<int:pk>/material", v.material), path("api/summaries", v.summaries), path("", app)]
