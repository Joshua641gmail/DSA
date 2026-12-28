import json, os, random, re, urllib.request

def make_cards(notes):
    """Uses your Cloudflare Worker if AI_WORKER_URL is set: POST {notes} -> {cards:[{prompt,answer}]}."""
    url = os.getenv("AI_WORKER_URL")
    if url:
        try:
            req = urllib.request.Request(url, json.dumps({"notes": notes}).encode(), {"Content-Type": "application/json", "Authorization": f"Bearer {os.getenv('AI_WORKER_KEY', '')}"})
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

IDEAS = ["Each member explains one idea from their course in five sentences. Find a link between two of them.",
         "Pick a campus problem. Each member suggests one way their field could help solve it.",
         "Write one quiz question for the group and answer someone else's."]

def suggest(name, topic, colleges):
    """Worker: POST {task: "challenge", ...} -> {text}. Falls back to a ready-made idea."""
    url = os.getenv("AI_WORKER_URL")
    if url:
        try:
            data = {"task": "challenge", "group": name, "topic": topic, "colleges": colleges}
            req = urllib.request.Request(url, json.dumps(data).encode(), {"Content-Type": "application/json", "Authorization": f"Bearer {os.getenv('AI_WORKER_KEY', '')}"})
            with urllib.request.urlopen(req, timeout=20) as r:
                return str(json.load(r)["text"])
        except (OSError, ValueError, KeyError, TypeError):
            pass
    return random.choice(IDEAS)
