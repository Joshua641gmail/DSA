import re
from collections import Counter

# Transparent starter vocabulary. Replace with evaluated language models later.
POSITIVE = {"webazigwe", "kirungi", "musanyufu", "thank", "good", "great", "excellent", "happy"}
NEGATIVE = {"kizibu", "bulumi", "bubi", "tewali", "problem", "bad", "poor", "angry", "terrible"}
TOPICS = {
    "water": {"amazzi", "mazzi", "water", "tap", "well"},
    "health": {"ddwaliro", "eddwaliro", "ddagala", "health", "hospital", "medicine"},
    "education": {"ssomero", "school", "teacher", "abasomesa", "student"},
    "roads & transport": {"enguudo", "road", "transport", "kkubo"},
    "electricity": {"amasannyalaze", "electricity", "power", "light"},
    "agriculture": {"ennima", "farmer", "crop", "ebyobulimi", "ebirime"},
}

def analyse_text(text):
    cleaned = re.sub(r"\s+", " ", text).strip()
    tokens = re.findall(r"[A-Za-zÀ-ÿ']+", cleaned.lower())
    if not cleaned:
        raise ValueError("Please enter some text to analyse.")

    positive_hits = [word for word in tokens if word in POSITIVE]
    negative_hits = [word for word in tokens if word in NEGATIVE]
    if len(positive_hits) > len(negative_hits):
        sentiment = "Positive cues"
    elif len(negative_hits) > len(positive_hits):
        sentiment = "Concern cues"
    else:
        sentiment = "Mixed / uncertain"

    topic_scores = {}
    for topic, vocabulary in TOPICS.items():
        count = sum(1 for word in tokens if word in vocabulary)
        if count:
            topic_scores[topic] = count
    topics = sorted(topic_scores, key=topic_scores.get, reverse=True)

    stop = {"the", "and", "for", "that", "with", "from", "this", "have", "there", "they", "our", "you", "are"}
    keywords = [word for word, count in Counter(tokens).most_common(8) if word not in stop and len(word) > 2]
    summary = (
        f"The text contains {sentiment.lower()} and may relate to "
        f"{', '.join(topics[:2]) if topics else 'a topic not yet covered by the starter vocabulary'}."
    )
    return {
        "summary": summary,
        "sentiment": sentiment,
        "topics": topics or ["Needs human review"],
        "keywords": keywords,
        "word_count": len(tokens),
        "language_note": "Language is not automatically identified. This is a rule-based demonstration, not a validated Luganda model.",
        "confidence_note": "No statistical confidence score is produced by this baseline.",
    }
