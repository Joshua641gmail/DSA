import json, os, secrets, time, urllib.request
from datetime import date, timedelta
from functools import lru_cache, wraps
from django.db.models import Sum
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from .ai import make_cards
from .models import Activity, Card, Course, Group, Member, Plan

hits = {}

@lru_cache(maxsize=512)
def whoami(token, _window):
    req = urllib.request.Request(os.environ["SUPABASE_URL"] + "/auth/v1/user", headers={"apikey": os.environ["SUPABASE_ANON_KEY"], "Authorization": "Bearer " + token})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.load(r)["id"]

def api(method):
    def deco(fn):
        @wraps(fn)
        def inner(request, **kw):
            if request.method not in method.split():
                return JsonResponse({"error": "Method not allowed"}, status=405)
            try:
                uid = whoami(request.headers.get("Authorization", "")[7:], int(time.time() // 300))
            except Exception:
                return JsonResponse({"error": "Please sign in again."}, status=401)
            minute = int(time.time() // 60)
            start, n = hits.get(uid, (minute, 0))
            hits[uid] = (minute, n + 1 if start == minute else 1)
            if hits[uid][1] > 120:
                return JsonResponse({"error": "Too many requests. Wait a minute."}, status=429)
            try:
                today = date.fromisoformat(request.headers.get("X-Today", ""))
                if abs((today - date.today()).days) > 1:
                    raise ValueError
                body = json.loads(request.body or "{}")
                return fn(request, uid, today, body, **kw) or JsonResponse({"ok": True})
            except (ValueError, KeyError, TypeError):
                return JsonResponse({"error": "Check your entries and try again."}, status=400)
        return inner
    return deco

def streak(days, today):
    """Consecutive study days; one missed day per week is forgiven."""
    d, n, last_miss = today if today in days else today - timedelta(1), 0, -7
    while d in days or (n - last_miss >= 7 and d - timedelta(1) in days):
        if d in days:
            n += 1
        else:
            last_miss = n
        d -= timedelta(1)
    return n

@api("GET")
def state(request, uid, today, body):
    log = Activity.objects.filter(user=uid)
    days = {}
    for a in log:
        days[a.date] = days.get(a.date, 0) + a.mins
    plan = Plan.objects.filter(user=uid).values("name", "cue", "mins", "reward").first()
    due = Card.objects.filter(course__user=uid, due__lte=today).order_by("due")
    courses = [{"id": c.id, "name": c.name, "exam": c.exam, "notes": c.notes, "total": c.cards.count(), "strong": c.cards.filter(box__gte=3).count()} for c in Course.objects.filter(user=uid).order_by("exam")]
    return JsonResponse({"plan": plan, "courses": courses, "due": list(due.values("id", "prompt", "answer")[:15]),
        "streak": streak(set(days), today), "today": days.get(today, 0), "xp": log.aggregate(x=Sum("xp"))["x"] or 0,
        "days": {d.isoformat(): m for d, m in days.items()}})

@api("POST")
def plan(request, uid, today, b):
    Plan.objects.update_or_create(user=uid, defaults={"name": b["name"][:40], "cue": b["cue"][:80], "mins": min(max(int(b["mins"]), 2), 90), "reward": b.get("reward", "")[:80]})

@api("POST")
def courses(request, uid, today, b):
    name, notes = b["name"].strip()[:80], b["notes"].strip()[:20000]
    if not name or not notes or Course.objects.filter(user=uid).count() >= 20:
        raise ValueError
    exam, cards = date.fromisoformat(b["exam"]), make_cards(notes)
    c = Course.objects.create(user=uid, name=name, exam=exam, notes=notes)
    Card.objects.bulk_create([Card(course=c, prompt=p, answer=a, due=today) for p, a in cards])

@api("DELETE")
def course(request, uid, today, body, pk):
    get_object_or_404(Course, pk=pk, user=uid).delete()

@api("POST")
def session(request, uid, today, b):
    mins = min(max(int(b["mins"]), 1), 180)
    Activity.objects.create(user=uid, date=today, mins=mins, xp=mins * 2)

@api("POST")
def review(request, uid, today, b):
    c = get_object_or_404(Card, pk=b["id"], course__user=uid, due__lte=today)
    c.box = min(c.box + 1, 5) if b["good"] else 0
    c.due = today + timedelta([1, 1, 3, 7, 14, 30][c.box])
    c.save()
    Activity.objects.create(user=uid, date=today, xp=10 if b["good"] else 3)

@api("GET POST DELETE")
def group(request, uid, today, b):
    """Joining is the opt-in: members see each other's first name and weekly XP."""
    if request.method == "DELETE":
        Member.objects.filter(user=uid).delete()
        return
    if request.method == "POST":
        if not Plan.objects.filter(user=uid).exists():
            raise ValueError
        if b.get("code"):
            g = Group.objects.filter(code=b["code"].strip().upper()).first()
            if not g:
                return JsonResponse({"error": "No group has that code."}, status=404)
        else:
            g = Group.objects.create(name=b["name"].strip()[:40], code=secrets.token_hex(4).upper())
        Member.objects.update_or_create(user=uid, defaults={"group": g})
        return
    me = Member.objects.filter(user=uid).select_related("group").first()
    if not me:
        return JsonResponse({"group": None})
    ids = list(Member.objects.filter(group=me.group).values_list("user", flat=True))
    names = dict(Plan.objects.filter(user__in=ids).values_list("user", "name"))
    xp = dict(Activity.objects.filter(user__in=ids, date__gt=today - timedelta(7)).values("user").annotate(x=Sum("xp")).values_list("user", "x"))
    board = sorted(({"name": names.get(i, "Student"), "xp": xp.get(i, 0), "me": i == uid} for i in ids), key=lambda r: -r["xp"])
    return JsonResponse({"group": {"name": me.group.name, "code": me.group.code}, "board": board})

def mine(uid):
    return [Plan.objects.filter(user=uid), Course.objects.filter(user=uid), Activity.objects.filter(user=uid), Member.objects.filter(user=uid)]

@api("GET")
def export(request, uid, today, b):
    data = {q.model.__name__: list(q.values()) for q in mine(uid)}
    data["Card"] = list(Card.objects.filter(course__user=uid).values())
    return JsonResponse(data)

@api("DELETE")
def account(request, uid, today, b):
    key = os.getenv("SUPABASE_SERVICE_KEY")
    if not key:
        return JsonResponse({"error": "Account deletion is not set up yet."}, status=503)
    headers = {"apikey": key}
    if key.startswith("eyJ"):
        headers["Authorization"] = "Bearer " + key
    req = urllib.request.Request(f"{os.environ['SUPABASE_URL']}/auth/v1/admin/users/{uid}", method="DELETE", headers=headers)
    try:
        urllib.request.urlopen(req, timeout=10).close()
    except OSError:
        return JsonResponse({"error": "Could not delete the account. Try again."}, status=502)
    for q in mine(uid):
        q.delete()
