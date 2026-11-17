"""Topic manager — the discussion topic catalogue (app/data/gd_topics.json) and custom topics."""
import json
import re
from functools import lru_cache
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parents[2] / "data" / "gd_topics.json"
DIFFICULTIES = ("beginner", "intermediate", "advanced")

# Talking points for custom topics when Gemini is unavailable (offline mode).
GENERIC_FOR = [
    "The main benefit is efficiency: it can save time and money for the people involved.",
    "Similar changes elsewhere have created new opportunities once people adapted.",
    "Waiting has a cost too, because problems usually grow when we delay decisions.",
    "If it is introduced in phases, the risks can be measured and corrected early.",
]
GENERIC_AGAINST = [
    "The costs often fall on the people with the least power to adapt.",
    "We may be overestimating the benefits because the evidence is still early.",
    "Implementation is where good ideas usually fail, through weak planning or funding.",
    "There are alternatives that achieve the same goal with fewer side effects.",
]


@lru_cache
def all_topics() -> list[dict]:
    return json.loads(DATA_FILE.read_text(encoding="utf-8"))


def catalogue() -> list[dict]:
    """Public view for the setup screen (no talking points)."""
    return [
        {"id": t["id"], "title": t["title"], "category": t["category"], "difficulty": t["difficulty"], "context": t["context"]}
        for t in all_topics()
    ]


def get_topic(topic_id: str | None, custom_title: str | None = None) -> dict:
    if custom_title and custom_title.strip():
        title = re.sub(r"\s+", " ", custom_title.strip())[:160]
        if title[-1] not in ".?!":
            title += "?"
        return {"id": "custom", "title": title, "category": "Custom", "difficulty": "intermediate",
                "context": "A topic chosen by the student.", "for": GENERIC_FOR, "against": GENERIC_AGAINST}
    for topic in all_topics():
        if topic["id"] == topic_id:
            return topic
    return all_topics()[0]
