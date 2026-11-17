"""
Scoring engine — the 100-point scorecard.

  Content  (50)  relevance 20 · depth & accuracy 20 · structure 10
                 → Gemini evaluates every answer; a transparent heuristic
                   (keyword overlap, detail, structure markers) is the fallback
  Delivery (30)  pace 10 · filler words & fluency 10 · clarity 10
                 → from Whisper: words per minute, fillers, speech confidence
  Presence (20)  eye contact 10 · posture & composure 10
                 → from YOLO + OpenCV camera frames and tab-switch alerts

All scores are integers per criterion; the total is always their sum.
"""
import re
from statistics import mean

from . import gemini
from ..catalog import criterion_max

IDEAL_PACE = (120, 160)
STOPWORDS = set(
    "the a an and or of to in on for with your you me my is are was were be what how why when which tell about "
    "this that it do does did have has can could would should from as at by their they them our we us one".split()
)
STRUCTURE_MARKERS = [
    "first", "second", "then", "next", "finally", "because", "so that", "therefore", "for example",
    "for instance", "situation", "task", "action", "result", "as a result", "learned", "in conclusion", "overall",
]


def _clamp(value: float) -> float:
    return max(0.0, min(1.0, value))


def _points(key: str, ratio: float) -> int:
    return int(round(_clamp(ratio) * criterion_max(key)))


def _keywords(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z][a-z\-]+", text.lower()) if len(w) > 3 and w not in STOPWORDS}


# ---------------------------------------------------------------- content

def _heuristic_answer(question: str, answer: str) -> dict:
    """0–1 ratios for relevance, depth and structure of one answer."""
    words = len(answer.split())
    if words == 0:
        return {"relevance": 0.0, "depth": 0.0, "structure": 0.0}
    q_words, a_words = _keywords(question), _keywords(answer)
    overlap = len(q_words & a_words) / max(1, min(len(q_words), 6))
    relevance = _clamp(0.45 + 0.45 * overlap + (0.1 if words >= 25 else 0))
    length_score = _clamp(words / 90) if words < 90 else _clamp(1 - (words - 250) / 400)
    specifics = len(re.findall(r"\d", answer)) > 0 or "example" in answer.lower() or "instance" in answer.lower()
    depth = _clamp(0.35 + 0.5 * length_score + (0.15 if specifics else 0))
    markers = sum(1 for marker in STRUCTURE_MARKERS if marker in answer.lower())
    structure = _clamp(0.4 + 0.15 * markers)
    return {"relevance": relevance, "depth": depth, "structure": structure}


def _gemini_content(pairs: list[dict], context: str):
    answered = [p for p in pairs if p["answer"]]
    if not answered:
        return None
    listing = "\n".join(f"Q{i + 1}: {p['question']}\nA{i + 1}: {p['answer'] or '(not answered)'}" for i, p in enumerate(pairs))
    data = gemini.generate_json(f"""You are a strict but encouraging placement interviewer. {context}
Evaluate each answer (transcribed from speech, so ignore punctuation). Return JSON only:
{{"perQuestion": [{{"score": 0-10}} one per question in order, 0 if not answered],
  "relevance": 0-20, "depth": 0-20, "structure": 0-10,
  "strengths": [2-3 short, specific sentences], "improvements": [2-3], "suggestions": [2-3 actionable tips]}}

{listing}""", temperature=0.2)
    if not isinstance(data, dict) or not isinstance(data.get("perQuestion"), list):
        return None
    try:
        return {
            "perQuestion": [float(item.get("score", 0)) if isinstance(item, dict) else float(item) for item in data["perQuestion"]],
            "relevance": float(data["relevance"]) / 20,
            "depth": float(data["depth"]) / 20,
            "structure": float(data["structure"]) / 10,
            "strengths": [str(s) for s in data.get("strengths") or []][:3],
            "improvements": [str(s) for s in data.get("improvements") or []][:3],
            "suggestions": [str(s) for s in data.get("suggestions") or []][:3],
        }
    except (KeyError, TypeError, ValueError):
        return None


def score_content(pairs: list[dict], context: str) -> dict:
    """pairs: [{question, answer}] → ratios, per-question scores (0–10) and feedback."""
    ai = _gemini_content(pairs, context)
    heuristics = [_heuristic_answer(p["question"], p["answer"]) for p in pairs]
    per_question = [round(mean(h.values()) * 10, 1) if p["answer"] else 0.0 for p, h in zip(pairs, heuristics)]

    if ai:
        scores = ai["perQuestion"] + [0.0] * (len(pairs) - len(ai["perQuestion"]))
        return {
            "relevance": ai["relevance"], "depth": ai["depth"], "structure": ai["structure"],
            "perQuestion": [round(min(10.0, max(0.0, s)), 1) for s in scores[: len(pairs)]],
            "feedback": ai, "engine": "gemini",
        }

    completion = sum(1 for p in pairs if p["answer"]) / max(1, len(pairs))
    answered = [h for p, h in zip(pairs, heuristics) if p["answer"]] or [{"relevance": 0, "depth": 0, "structure": 0}]
    return {
        "relevance": mean(h["relevance"] for h in answered) * completion,
        "depth": mean(h["depth"] for h in answered) * completion,
        "structure": mean(h["structure"] for h in answered) * completion,
        "perQuestion": per_question,
        "feedback": None,
        "engine": "heuristic",
    }


# ---------------------------------------------------------------- delivery

def score_delivery(speech: list[dict]) -> dict:
    """speech: [{words, paceWpm, fillerWords, clarity, engine}] for answered items."""
    heard = [s for s in speech if s.get("words")]
    if not heard:
        return {"pace": 0.0, "fluency": 0.0, "clarity": 0.0, "paceWpm": 0, "fillers": 0, "words": 0}
    total_words = sum(s["words"] for s in heard)
    pace = round(sum(s["paceWpm"] * s["words"] for s in heard) / total_words)
    low, high = IDEAL_PACE
    distance = max(low - pace, pace - high, 0)
    fillers = sum(s["fillerWords"] for s in heard)
    per_hundred = fillers / total_words * 100
    return {
        "pace": _clamp(1 - distance / 80),
        "fluency": _clamp(1 - per_hundred * 0.12),
        "clarity": _clamp(mean(s["clarity"] for s in heard)),
        "paceWpm": pace,
        "fillers": fillers,
        "words": total_words,
    }


# ---------------------------------------------------------------- presence

def score_presence(presence: dict, tab_switches: int) -> dict:
    frames = presence.get("frames", 0)
    if frames == 0:
        return {"eyeContact": 0.5, "composure": _clamp(0.6 - 0.1 * tab_switches), "frames": 0}
    looking = presence.get("looking", 0) / frames
    present = presence.get("facePresent", 0) / frames
    composure = present - 0.15 * bool(presence.get("phone")) - 0.15 * bool(presence.get("multiplePeople")) - 0.1 * tab_switches
    return {"eyeContact": _clamp(looking * 1.1), "composure": _clamp(composure), "frames": frames,
            "looking": looking, "present": present}


# ---------------------------------------------------------------- scorecard

def build_scorecard(content: dict, delivery: dict, presence: dict, *, tab_switches: int, presence_note: str | None = None) -> dict:
    criteria = {
        "relevance": _points("relevance", content["relevance"]),
        "depth": _points("depth", content["depth"]),
        "structure": _points("structure", content["structure"]),
        "pace": _points("pace", delivery["pace"]),
        "fluency": _points("fluency", delivery["fluency"]),
        "clarity": _points("clarity", delivery["clarity"]),
        "eyeContact": _points("eyeContact", presence["eyeContact"]),
        "composure": _points("composure", presence["composure"]),
    }

    strengths, improvements, suggestions = [], [], []
    feedback = content.get("feedback")
    if feedback:
        strengths += feedback["strengths"]
        improvements += feedback["improvements"]
        suggestions += feedback["suggestions"]
    else:
        if content["relevance"] >= 0.7:
            strengths.append("Your answers stayed on topic and addressed the questions asked.")
        if content["structure"] < 0.6:
            improvements.append("Answers would be easier to follow with a clear structure.")
            suggestions.append("Structure each answer as point → reason → example (or STAR for behavioural questions).")
        if content["depth"] < 0.6:
            improvements.append("Answers needed more specific detail — numbers, tools or outcomes.")
            suggestions.append("Prepare one real example with a measurable result for each main topic.")

    if delivery["words"]:
        low, high = IDEAL_PACE
        if low <= delivery["paceWpm"] <= high:
            strengths.append(f"Comfortable speaking pace — about {delivery['paceWpm']} words per minute.")
        else:
            improvements.append(
                f"Speaking pace was {'fast' if delivery['paceWpm'] > high else 'slow'} at about {delivery['paceWpm']} words per minute."
            )
            suggestions.append("Aim for 120–160 words per minute — pause briefly between points.")
        if delivery["fillers"] >= 4:
            improvements.append(f"{delivery['fillers']} filler words were detected (um, uh, like …).")
            suggestions.append("Replace filler words with a short, silent pause.")
        elif delivery["words"] >= 40:
            strengths.append("Very few filler words — your delivery sounded confident.")
    else:
        improvements.append("We could not hear any spoken answers, so Delivery could not be measured.")
        suggestions.append("Check that your microphone is allowed and speak clearly towards it.")

    if presence_note:
        improvements.append(presence_note)
    elif presence.get("frames"):
        if presence.get("looking", 0) >= 0.7:
            strengths.append("Good eye contact with the camera for most of the session.")
        else:
            improvements.append("You looked away from the camera for a large part of the session.")
            suggestions.append("Keep your face centred and look at the camera while answering.")
    if tab_switches:  # integrity comes first — it is the most important feedback
        improvements.insert(0, f"{tab_switches} integrity alert(s) were raised for leaving the session tab.")

    return {
        "criteriaScores": criteria,
        "strengths": (strengths or ["You showed up and practised — consistency is the fastest way to improve."])[:4],
        "improvements": (improvements or ["Keep refining your examples to make them even more specific."])[:4],
        "suggestions": (suggestions or ["Practise again with a harder difficulty level to keep improving."])[:4],
    }
