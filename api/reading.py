"""Splits material into short passages and ranks them against the course outline (keyword matching)."""
import re

STOP = {"and", "the", "of", "to", "in", "for", "with", "an", "on", "introduction", "basic", "systems"}

def words(text):
    return {w.rstrip("s") for w in re.findall(r"[a-z0-9]{2,}", text.lower()) if w not in STOP}

def plan_chunks(text, notes):
    """Returns [(position, topic, passage, is_core)]. Core = the best 3 passages for each outline topic."""
    all_words = text.split()
    parts = [" ".join(all_words[i:i + 180]) for i in range(0, len(all_words), 180)][:600]
    topics = [t.strip(" .") for t in notes.split("\n") if t.strip() and not t.startswith("Reference") and "add your lecture notes" not in t]
    if not topics:
        return [(i, "", p, True) for i, p in enumerate(parts)]
    scored = []
    for p in parts:
        have = words(p)
        score, k = max((len(words(t) & have) / max(len(words(t)), 1), -k) for k, t in enumerate(topics))
        scored.append((score, -k))
    core = set()
    for k in range(len(topics)):
        best = sorted((i for i, (s, t) in enumerate(scored) if t == k and s > 0), key=lambda i: -scored[i][0])
        core.update(best[:3])
    return [(i, topics[scored[i][1]][:120] if scored[i][0] else "", p, i in core) for i, p in enumerate(parts)]
