"""
Evaluation service — the end-of-discussion summary and scorecard.

Uses MockMate's existing evaluation system (app/ai/scoring.py):
  • Content   — Gemini evaluation of the student's contributions (or the
                built-in heuristic scorer when Gemini is unavailable)
  • Delivery  — Whisper speech metrics: pace, filler words, clarity
  • Presence  — a group discussion has no camera, so this section measures
                participation: contributions made and invitations taken

Nothing is scored when the student did not speak.
"""
from ...ai import scoring


def _speaking_seconds(turns: list[dict]) -> float:
    total = 0.0
    for turn in turns:
        metrics = turn.get("metrics") or {}
        words = metrics.get("words") or 0
        pace = metrics.get("paceWpm") or 0
        if words and pace:
            total += words / pace * 60
        else:
            total += metrics.get("durationSeconds") or 0
    return round(total, 1)


def evaluate(*, topic: dict, turns: list[dict], elapsed_seconds: int) -> dict:
    """turns: committed turns [{speaker, kind, text, metrics}] in order."""
    user_turns = [t for t in turns if t["speaker"] == "USER"]
    panel_turns = [t for t in turns if t["speaker"] in ("AVA", "LEO", "MAX")]
    invites = [t for t in turns if t["kind"] == "invite"]
    speaking = _speaking_seconds(user_turns)
    contributions = len(user_turns)

    # Invitations the student answered (spoke before the next invitation or the end).
    answered = 0
    for index, turn in enumerate(turns):
        if turn["kind"] != "invite":
            continue
        for later in turns[index + 1:]:
            if later["speaker"] == "USER":
                answered += 1
                break
            if later["kind"] in ("invite", "conclusion"):
                break

    words = sum((t.get("metrics") or {}).get("words", 0) for t in user_turns)
    total_words = words + sum(len(t["text"].split()) for t in panel_turns)
    share = words / total_words if total_words else 0.0
    summary = {
        "durationSeconds": int(elapsed_seconds),
        "userSpeakingSeconds": speaking,
        "contributions": contributions,
        "userWords": words,
        "shareOfDiscussion": round(share, 2),
        "invitations": len(invites),
        "invitationsTaken": answered,
        "agentTurns": len(panel_turns),
    }

    if not user_turns:
        summary.update(
            evaluated=False,
            communicationFeedback=["No spoken contributions were recorded, so communication could not be evaluated."],
            participationFeedback=[
                "You did not take the floor during this discussion."
                + (f" MOD invited you {len(invites)} time(s)." if invites else ""),
                "In a real GD, aim for at least three contributions spread across the discussion.",
            ],
            strengths=[],
            improvements=["Turn on the microphone and add at least one point early in the discussion."],
            scoring=None,
        )
        return summary

    # Each contribution is evaluated against what it was responding to.
    pairs = []
    for turn in user_turns:
        position = turns.index(turn)
        before = next((t for t in reversed(turns[:position]) if t["speaker"] != "USER"), None)
        prompt = f"{topic['title']} — responding to {before['speaker']}: “{before['text'][:240]}”" if before else topic["title"]
        pairs.append({"question": prompt, "answer": turn["text"]})
    content = scoring.score_content(
        pairs,
        f"This is a group discussion on: {topic['title']}. Each item is one spoken contribution by the student, "
        "with the statement it followed. Evaluate relevance to the discussion, depth of reasoning and structure.",
    )
    delivery = scoring.score_delivery([t.get("metrics") or {} for t in user_turns])
    expected = max(3, len(invites))
    participation = min(1.0, contributions / expected)
    presence = {"eyeContact": participation, "composure": min(1.0, 0.5 + share * 2), "frames": 0}
    card = scoring.build_scorecard(content, delivery, presence, tab_switches=0)

    communication = []
    if delivery["words"]:
        communication.append(f"Average pace about {delivery['paceWpm']} words per minute (120–160 is ideal for a GD).")
        communication.append(
            f"{delivery['fillers']} filler word(s) detected in {delivery['words']} words."
            if delivery["fillers"] else "No filler words were detected."
        )
        communication.append(f"Speech clarity (Whisper confidence): {round(delivery['clarity'] * 100)}%.")
    participation_feedback = [
        f"You made {contributions} contribution(s) and spoke for about {round(speaking)} seconds.",
        f"Your words were about {round(share * 100)}% of everything said at the table.",
    ]
    if invites:
        participation_feedback.append(f"You took {answered} of {len(invites)} invitation(s) from MOD.")
    if contributions < 3:
        participation_feedback.append("Aim for at least three contributions spread across the discussion.")

    summary.update(
        evaluated=True,
        communicationFeedback=communication,
        participationFeedback=participation_feedback,
        strengths=card["strengths"],
        improvements=card["improvements"],
        suggestions=card["suggestions"],
        scoring={"engine": content.get("engine"), "criteriaScores": card["criteriaScores"],
                 "presenceBasis": "participation (group discussions are audio-only)"},
    )
    return summary
