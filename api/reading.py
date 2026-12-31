"""Keeps only passages that match the course outline; front matter, indexes and unrelated chapters are dropped."""
import re

STOP = {"and", "the", "of", "to", "in", "for", "with", "an", "on", "introduction", "basic", "system", "data", "using", "module"}
JUNK = re.compile(r"(\.\s?){6,}|table of contents|all rights reserved|isbn|copyright|acknowledg|about the author|preface|foreword|dedicat|biograph|was born|received (his|her) |professor (of|at)|this (book|edition|textbook)|we (would like to )?thank|grateful to|publish(er|ed by)|chapter notes|bibliograph", re.I)

def words(text):
    return {w.rstrip("s") for w in re.findall(r"[a-z0-9\-]{2,}", text.lower())} - STOP

def passages(text):
    buf, n = [], 0
    for sentence in re.split(r"(?<=[.!?])\s+", " ".join(text.split())):
        buf.append(sentence)
        n += len(sentence.split())
        if n >= 160:
            yield " ".join(buf)
            buf, n = [], 0
    if n >= 30:
        yield " ".join(buf)

def useful(p):
    letters = sum(c.isalpha() or c.isspace() for c in p) / len(p)
    return letters > 0.75 and len(p.split()) < 450 and not JUNK.search(p)

def plan_chunks(text, notes):
    """Returns [(position, topic, passage, is_core)]: per outline topic the best 3 (core) and next 4 (extension)."""
    parts = [p for p in passages(text) if useful(p)]
    if len(parts) > 60:
        parts = parts[len(parts) // 25:]  # skip a long book's front matter
    topics = [t.strip(" .") for t in notes.split("\n") if t.strip() and not t.startswith("Reference") and "add your lecture notes" not in t]
    if not topics:
        return [(i, "", p, True) for i, p in enumerate(parts[:300])]
    have = [re.findall(r"[a-z0-9\-]{2,}", p.lower()) for p in parts]
    chosen = {}
    for t in topics:
        keys = words(t)
        ranked = []
        for i, tokens in enumerate(have):
            hits = [w.rstrip("s") for w in tokens if w.rstrip("s") in keys]
            if len(set(hits)) >= min(2, len(keys)) and len(hits) >= 3:
                ranked.append((len(set(hits)) * 5 + min(len(hits), 15), -i))
        for rank, (_, i) in enumerate(sorted(ranked, reverse=True)[:7]):
            chosen.setdefault(-i, (t[:120], rank < 3))
    return [(i, chosen[i][0], parts[i], chosen[i][1]) for i in sorted(chosen)]
