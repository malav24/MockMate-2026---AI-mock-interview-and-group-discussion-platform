"""
Conversation memory — the shared context every agent reasons over.

Built from the committed turns of one discussion (turns that were actually
played or spoken). Provides the transcript, the points each speaker has
already made (so nobody repeats them) and the counters the turn manager
uses.
"""
from ...agents.base_agent import PANEL


class ConversationMemory:
    def __init__(self, turns: list[dict]):
        """turns: [{speaker, kind, text, meta}] in spoken order (committed only)."""
        self.turns = turns

    # ------------------------------------------------------------------ basic views

    def last(self) -> dict | None:
        return self.turns[-1] if self.turns else None

    def transcript(self) -> list[dict]:
        return [{"speaker": t["speaker"], "kind": t["kind"], "text": t["text"], "meta": t.get("meta") or {}} for t in self.turns]

    def points_made(self) -> dict[str, list[str]]:
        points: dict[str, list[str]] = {}
        for turn in self.turns:
            point = (turn.get("meta") or {}).get("point")
            if turn["speaker"] == "USER":
                point = turn["text"][:140]
            if point:
                points.setdefault(turn["speaker"], []).append(point)
        return points

    def used_point_keys(self) -> set[str]:
        return {(t.get("meta") or {}).get("pointKey") for t in self.turns if (t.get("meta") or {}).get("pointKey")}

    # ------------------------------------------------------------------ counters

    def panel_turn_count(self) -> int:
        return sum(1 for t in self.turns if t["speaker"] in PANEL)

    def last_index_of(self, speaker: str) -> int:
        for index in range(len(self.turns) - 1, -1, -1):
            if self.turns[index]["speaker"] == speaker:
                return index
        return -1

    def _turns_after(self, index: int) -> list[dict]:
        return self.turns[index + 1:]

    def panel_turns_since_user(self) -> int:
        return sum(1 for t in self._turns_after(self.last_index_of("USER")) if t["speaker"] in PANEL)

    def panel_turns_since(self, speaker: str) -> int:
        return sum(1 for t in self._turns_after(self.last_index_of(speaker)) if t["speaker"] in PANEL)

    def invites_since_user(self) -> int:
        return sum(1 for t in self._turns_after(self.last_index_of("USER")) if t["kind"] == "invite")

    def invite_count(self) -> int:
        return sum(1 for t in self.turns if t["kind"] == "invite")

    def concluded(self) -> bool:
        return any(t["kind"] == "conclusion" for t in self.turns)

    def last_panel_speaker(self) -> str | None:
        for turn in reversed(self.turns):
            if turn["speaker"] in PANEL:
                return turn["speaker"]
        return None

    def recent_speakers(self, count: int) -> list[str]:
        return [t["speaker"] for t in self.turns[-count:]]

    def user_turns(self) -> list[dict]:
        return [t for t in self.turns if t["speaker"] == "USER"]
