"""
Static content shared with the web app: domains, the 100-point rubric,
the question bank, the aptitude quiz and fallback content. Loaded once from
app/data/*.json.
"""
import json
from functools import lru_cache
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent / "data"


@lru_cache
def load(name: str):
    with open(DATA_DIR / f"{name}.json", encoding="utf-8") as file:
        return json.load(file)


def domains() -> list[dict]:
    return load("domains")


def domain_by_id(domain_id: str) -> dict:
    return next((d for d in domains() if d["id"] == domain_id), domains()[0])


def domain_for_programme(programme: str) -> str:
    match = next((d for d in domains() if programme in d["programmes"]), None)
    return match["id"] if match else domains()[0]["id"]


def quiz_catalog() -> dict:
    """Categories, topics, formats, difficulties and programming languages."""
    return load("quiz_catalog")


def quiz_category(category_id: str) -> dict | None:
    return quiz_catalog()["categories"].get(category_id)


def rubric() -> dict:
    """{content|delivery|presence: {label, maxPoints, criteria: [{key, label, maxPoints}]}}"""
    return load("rubric")


def criterion_max(key: str) -> int:
    for component in rubric().values():
        for criterion in component["criteria"]:
            if criterion["key"] == key:
                return criterion["maxPoints"]
    return 0
