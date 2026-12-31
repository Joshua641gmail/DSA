import json, os, secrets, time, urllib.request
from datetime import date, timedelta
from functools import lru_cache, wraps
from django.db.models import Count, Sum
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from .reading import plan_chunks
from .ai import lesson, make_cards, suggest
from .models import Chunk, Activity, Card, Block, Course, Group, Membership, Note, Plan, Post, Report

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
    plan = Plan.objects.filter(user=uid).values("name", "cue", "mins", "reward", "college", "interests").first()
    due = Card.objects.filter(course__user=uid, due__lte=today).order_by("due")
    courses = [{"id": c.id, "name": c.name, "exam": c.exam, "notes": c.notes, "total": c.cards.count(), "strong": c.cards.filter(box__gte=3).count()} for c in Course.objects.filter(user=uid).order_by("exam", "id")]
    return JsonResponse({"notes": list(Note.objects.filter(user=uid).order_by("-id").values("id", "title", "text")), "plan": plan, "courses": courses, "due": list(due.values("id", "prompt", "answer")[:15]),
        "streak": streak(set(days), today), "today": days.get(today, 0), "xp": log.aggregate(x=Sum("xp"))["x"] or 0,
        "days": {d.isoformat(): m for d, m in days.items()}})

@api("POST")
def plan(request, uid, today, b):
    Plan.objects.update_or_create(user=uid, defaults={"name": b["name"][:40], "cue": b["cue"][:80], "mins": min(max(int(b["mins"]), 2), 180), "reward": b.get("reward", "")[:80], "college": b.get("college", "")[:80], "interests": b.get("interests", "")[:120]})

@api("POST")
def courses(request, uid, today, b):
    name, notes = b["name"].strip()[:80], b["notes"].strip()[:20000]
    if not name or not notes or Course.objects.filter(user=uid).count() >= 20:
        raise ValueError
    exam = date.fromisoformat(b["exam"]) if b.get("exam") else None
    own = None if os.getenv("AI_WORKER_URL") else b.get("cards")
    cards = [(str(p)[:500], str(a)[:200]) for p, a in own[:30]] if own else make_cards(notes)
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
    c.box = max(c.box, 1) if b["good"] == "ok" else min(c.box + 1, 5) if b["good"] else 0
    c.due = today + timedelta([1, 1, 3, 7, 14, 30][c.box])
    c.save()
    Activity.objects.create(user=uid, date=today, xp=10 if b["good"] else 3)

def leave(m):
    g = m.group
    m.delete()
    nxt = g.members.order_by("id").first()
    if not nxt:
        g.delete()
    elif g.owner == m.user:
        g.owner = nxt.user
        g.save()

def people(ids):
    return {p.user: p for p in Plan.objects.filter(user__in=ids)}

@api("GET POST")
def groups(request, uid, today, b):
    if request.method == "POST":
        if not Plan.objects.filter(user=uid).exists() or Membership.objects.filter(user=uid).count() >= 10:
            raise ValueError
        if b.get("name"):
            g = Group.objects.create(name=b["name"].strip()[:40], topic=b.get("topic", "")[:60], public=b.get("public") == "on", board=b.get("board") == "on", owner=uid, code=secrets.token_hex(4).upper())
        else:
            q = {"code": b["code"].strip().upper()} if b.get("code") else {"pk": b["id"], "public": True}
            g = Group.objects.filter(**q).first()
            if not g:
                return JsonResponse({"error": "Group not found."}, status=404)
        Membership.objects.get_or_create(group=g, user=uid)
        return
    mine_ids = list(Membership.objects.filter(user=uid).values_list("group", flat=True))
    me = Plan.objects.filter(user=uid).first()
    words = set((me.interests if me else "").lower().replace(",", " ").split())
    for c in Course.objects.filter(user=uid):
        words |= set(c.name.lower().split())
    found = sorted(Group.objects.filter(public=True).exclude(pk__in=mine_ids)[:200], key=lambda g: -len(words & set(f"{g.name} {g.topic}".lower().split())))
    row = lambda g: {"id": g.id, "name": g.name, "topic": g.topic}
    return JsonResponse({"mine": [row(g) for g in Group.objects.filter(pk__in=mine_ids)], "discover": [row(g) for g in found[:12]]})

@api("GET POST")
def group(request, uid, today, b, pk):
    mem = get_object_or_404(Membership, group=pk, user=uid)
    g = mem.group
    if request.method == "POST":
        do = b["do"]
        if do == "leave":
            leave(mem)
        elif do == "post" and b["text"].strip():
            Post.objects.create(group=g, user=uid, text=b["text"].strip()[:600])
        elif do == "idea":
            colleges = sorted({p.college for p in people(g.members.values("user")).values() if p.college})
            if g.owner != uid and g.challenge:
                return JsonResponse({"error": "Only the group creator can change the challenge."}, status=403)
            g.challenge = suggest(g.name, g.topic, colleges)[:400]
            g.save()
        elif do in ("report", "block", "delete"):
            post = get_object_or_404(Post, pk=b["post"], group=g)
            if do == "report":
                Report.objects.get_or_create(post=post, user=uid)
            elif do == "block" and post.user != uid:
                Block.objects.get_or_create(user=uid, blocked=post.user)
            elif do == "delete" and uid in (g.owner, post.user):
                post.delete()
        elif do == "remove" and g.owner == uid:
            other = get_object_or_404(Membership, pk=b["member"], group=g)
            if other.user != uid:
                leave(other)
        else:
            raise ValueError
        return
    members = list(g.members.all())
    ids = [m.user for m in members]
    who = people(ids)
    xp = dict(Activity.objects.filter(user__in=ids, date__gt=today - timedelta(7)).values("user").annotate(x=Sum("xp")).values_list("user", "x"))
    name = lambda u: who[u].name if u in who else "Student"
    hidden = set(Block.objects.filter(user=uid).values_list("blocked", flat=True))
    posts = Post.objects.filter(group=g).exclude(user__in=hidden).annotate(n=Count("report")).filter(n__lt=3).order_by("-at")[:40]
    return JsonResponse({"name": g.name, "topic": g.topic, "code": g.code, "challenge": g.challenge, "owner": g.owner == uid, "board": g.board,
        "total": sum(xp.values()),
        "members": sorted(({"id": m.id, "name": name(m.user), "college": getattr(who.get(m.user), "college", ""), "interests": getattr(who.get(m.user), "interests", ""), "xp": xp.get(m.user, 0) if g.board else None, "me": m.user == uid} for m in members), key=lambda r: -(r["xp"] or 0)),
        "posts": [{"id": p.id, "name": name(p.user), "text": p.text, "me": p.user == uid} for p in posts]})

@api("POST DELETE")
def notes(request, uid, today, b):
    if request.method == "DELETE":
        Note.objects.filter(user=uid, pk=b["id"]).delete()
        return
    if not b["title"].strip() or not b["text"].strip() or Note.objects.filter(user=uid).count() >= 200:
        raise ValueError
    Note.objects.create(user=uid, title=b["title"].strip()[:80], text=b["text"][:20000])

def mine(uid):
    return [Plan.objects.filter(user=uid), Course.objects.filter(user=uid), Activity.objects.filter(user=uid), Note.objects.filter(user=uid), Post.objects.filter(user=uid), Report.objects.filter(user=uid), Block.objects.filter(user=uid), Membership.objects.filter(user=uid)]

@api("GET")
def export(request, uid, today, b):
    data = {q.model.__name__: list(q.values()) for q in mine(uid)}
    data["Chunk"] = list(Chunk.objects.filter(course__user=uid).values())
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
    for m in Membership.objects.filter(user=uid):
        leave(m)
    for q in mine(uid):
        q.delete()

@api("POST DELETE")
def material(request, uid, today, b, pk):
    c = get_object_or_404(Course, pk=pk, user=uid)
    if request.method == "DELETE":
        c.chunks.filter(lesson=None).delete()
        return
    text = str(b["text"])[:3000000]
    if len(text.split()) < 30:
        return JsonResponse({"error": "No readable text found. Scanned pages are not supported yet."}, status=400)
    new = plan_chunks(text, c.notes)
    if Chunk.objects.filter(course__user=uid).count() + len(new) > 3000:
        return JsonResponse({"error": "Storage limit reached. Remove some material first."}, status=400)
    if not new:
        return JsonResponse({"error": "Nothing in this file matches the course outline."}, status=400)
    start = c.chunks.count()
    Chunk.objects.bulk_create([Chunk(course=c, pos=start + i, topic=t, text=p, core=core) for i, t, p, core in new])

@api("GET POST")
def reading(request, uid, today, b):
    mine = Chunk.objects.filter(course__user=uid)
    mins = Plan.objects.get(user=uid).mins if Plan.objects.filter(user=uid).exists() else 10
    if request.method == "POST":
        ch = get_object_or_404(mine, pk=b["id"], done=None)
        if b.get("do") == "lesson":
            if not ch.lesson:
                data = lesson(ch.course.name, ch.topic, ch.text)
                if not data:
                    return JsonResponse({"error": "AI notes are not available right now."}, status=503)
                if not data["relevant"]:
                    ch.delete()
                    return
                ch.lesson = data
                ch.save()
            return
        ch.done = today
        ch.save()
        cards = [(q[0], q[1]) for q in ch.lesson["questions"]] if ch.lesson else make_cards(ch.text)[:2]
        Card.objects.bulk_create([Card(course=ch.course, prompt=p, answer=a, due=today) for p, a in cards])
        spent = max(1, round(len(ch.text.split()) / 90))
        Activity.objects.create(user=uid, date=today, mins=spent, xp=spent * 2)
        return
    # About 90 words per study minute leaves time for recall.
    every = list(Course.objects.filter(user=uid))
    one = int(request.GET.get("course") or 0)
    if one:
        mine = mine.filter(course=one)
    left = mins * 90 - sum(len(t.split()) for t in mine.filter(done=today).values_list("text", flat=True))
    courses = sorted([c for c in every if not one or c.id == one], key=lambda c: (c.exam is None or c.exam < today, c.exam or today, c.id))
    picks = []
    for core in (True, False):
        queues = [list(c.chunks.filter(done=None, core=core).order_by("pos")[:30]) for c in courses]
        while left > 0 and any(queues):
            for c, q in zip(courses, queues):
                if q and left > 0:
                    ch = q.pop(0)
                    left -= len(ch.text.split())
                    picks.append({"id": ch.id, "course": c.name, "topic": ch.topic, "text": ch.text, "core": core, "lesson": ch.lesson})
    total = mine.count()
    return JsonResponse({"picks": picks, "total": total, "done": mine.exclude(done=None).count(), "mins": mins, "ai": bool(os.getenv("AI_WORKER_URL"))})

@api("GET")
def summaries(request, uid, today, b):
    rows = Chunk.objects.filter(course__user=uid).exclude(lesson=None).order_by("course__name", "pos")
    return JsonResponse({"items": [{"id": c.id, "course": c.course.name, "topic": c.topic, "lesson": c.lesson} for c in rows.select_related("course")]})
