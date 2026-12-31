import json, os, random, re, urllib.request

def make_cards(notes):
    """Uses your Cloudflare Worker if AI_WORKER_URL is set: POST {notes} -> {cards:[{prompt,answer}]}."""
    url = os.getenv("AI_WORKER_URL")
    if url:
        try:
            req = urllib.request.Request(url, json.dumps({"notes": notes}).encode(), {"Content-Type": "application/json", "User-Agent": "Soma/1.0", "Authorization": f"Bearer {os.getenv('AI_WORKER_KEY', '')}"})
            with urllib.request.urlopen(req, timeout=20) as r:
                cards = [(str(c["prompt"]), str(c["answer"])[:200]) for c in json.load(r)["cards"][:30]]
            if cards:
                return cards
        except (OSError, ValueError, KeyError, TypeError):
            pass
    cards = []
    for s in re.split(r"(?<=[.!?])\s+|\n+", notes):
        words = re.findall(r"[^\W\d_]{5,}", s)
        if words:
            w = max(words, key=len)
            cards.append((s.replace(w, "_____", 1), w))
    return cards[:30]

IDEAS = ["Explain one thing you learnt this week in two sentences.",
         "Ask one question you are stuck on, then answer a classmate's.",
         "Give one real-life example of a topic from your course."]
OLD_IDEAS = ["Each member explains one idea from their course in five sentences. Find a link between two of them.",
         "Pick a campus problem. Each member suggests one way their field could help solve it.",
         "Write one quiz question for the group and answer someone else's."]

def suggest(name, topic, colleges):
    """Worker: POST {task: "challenge", ...} -> {text}. Falls back to a ready-made idea."""
    url = os.getenv("AI_WORKER_URL")
    if url:
        try:
            data = {"task": "challenge", "group": name, "topic": topic, "colleges": colleges}
            req = urllib.request.Request(url, json.dumps(data).encode(), {"Content-Type": "application/json", "User-Agent": "Soma/1.0", "Authorization": f"Bearer {os.getenv('AI_WORKER_KEY', '')}"})
            with urllib.request.urlopen(req, timeout=20) as r:
                return str(json.load(r)["text"])
        except (OSError, ValueError, KeyError, TypeError):
            pass
    return random.choice(IDEAS)

def lesson(course, topic, text):
    """Worker task "lesson" turns a passage into study notes. Returns None if unavailable."""
    url = os.getenv("AI_WORKER_URL")
    if not url:
        return None
    try:
        data = {"task": "lesson", "course": course, "topic": topic, "text": text}
        req = urllib.request.Request(url, json.dumps(data).encode(), {"Content-Type": "application/json", "User-Agent": "Soma/1.0", "Authorization": f"Bearer {os.getenv('AI_WORKER_KEY', '')}"})
        with urllib.request.urlopen(req, timeout=25) as r:
            d = json.load(r)
        return {"relevant": d.get("relevant") is not False, "summary": str(d["summary"])[:1500], "points": [str(p)[:300] for p in d["points"][:6]],
                "questions": [[str(q["prompt"])[:500], str(q["answer"])[:200]] for q in d["questions"][:3]]}
    except (OSError, ValueError, KeyError, TypeError) as e:
        print("AI lesson failed:", type(e).__name__, getattr(e, "code", ""), e, flush=True)
        return None
