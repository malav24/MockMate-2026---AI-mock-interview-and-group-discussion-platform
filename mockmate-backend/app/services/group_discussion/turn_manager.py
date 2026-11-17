"""
Turn manager — decides who speaks next, so only one voice is ever active.

Rules (in priority order):
  1. Nobody has spoken            → MOD opens the discussion.
  2. Time or turn budget is spent → MOD concludes, then the discussion ends.
  3. The student just spoke       → a panel agent responds to the student.
  4. The student has been quiet for several agent turns → MOD invites them.
  5. The panel has talked a long time without MOD → MOD steers briefly.
  6. Otherwise the panel continues, following each agent's role:
       after LEO or AVA makes a claim, MAX challenges it;
       after MAX challenges, LEO answers with reasoning;
       after a back-and-forth, AVA bridges and adds a new angle;
       otherwise the least recently heard agent speaks.
  An agent never speaks twice in a row.
"""
from dataclasses import dataclass

from ...agents.base_agent import PANEL
from .conversation_memory import ConversationMemory

CLOSING_WINDOW_SECONDS = 40   # MOD concludes when this little time is left
INVITE_AFTER_AGENT_TURNS = 5  # quiet-student threshold
MAX_INVITES = 3
STEER_AFTER_AGENT_TURNS = 7


@dataclass(frozen=True)
class TurnPlan:
    speaker: str
    kind: str  # intro | contribution | respond-user | invite | steer | conclusion
    respond_to: str | None = None


class TurnManager:
    def __init__(self, max_agent_turns: int):
        self.max_agent_turns = max_agent_turns

    def plan(self, memory: ConversationMemory, remaining_seconds: int) -> TurnPlan | None:
        last = memory.last()
        if last is None:
            return TurnPlan("MOD", "intro")
        if memory.concluded():
            return None
        if remaining_seconds <= CLOSING_WINDOW_SECONDS or memory.panel_turn_count() >= self.max_agent_turns:
            return TurnPlan("MOD", "conclusion")

        if last["speaker"] == "USER":
            return TurnPlan(self._responder_for_user(memory), "respond-user", "USER")

        quiet = memory.panel_turns_since_user()
        if quiet >= INVITE_AFTER_AGENT_TURNS and memory.invites_since_user() == 0 and memory.invite_count() < MAX_INVITES:
            return TurnPlan("MOD", "invite", None)
        if memory.panel_turns_since("MOD") >= STEER_AFTER_AGENT_TURNS:
            return TurnPlan("MOD", "steer", None)

        speaker = self._next_panel_speaker(memory)
        respond_to = last["speaker"] if last["speaker"] in (*PANEL, "USER") else None
        return TurnPlan(speaker, "contribution", respond_to)

    # ------------------------------------------------------------------ choices

    @staticmethod
    def _least_recent(memory: ConversationMemory, candidates) -> str:
        return min(candidates, key=lambda agent: (memory.last_index_of(agent), PANEL.index(agent)))

    def _responder_for_user(self, memory: ConversationMemory) -> str:
        previous = memory.last_panel_speaker()
        candidates = [a for a in PANEL if a != previous]
        return self._least_recent(memory, candidates)

    def _next_panel_speaker(self, memory: ConversationMemory) -> str:
        last = memory.last()
        speaker = last["speaker"]
        if speaker == "MOD":
            if last["kind"] == "intro":
                return "LEO"
            if last["kind"] == "invite":  # the student stayed quiet
                return "AVA"
            return self._least_recent(memory, PANEL)

        candidates = [a for a in PANEL if a != speaker]
        recent = memory.recent_speakers(2)
        if speaker in ("LEO", "AVA") and "MAX" not in recent:
            return "MAX"
        if speaker == "MAX":
            # A challenge gets an answer; after LEO ↔ MAX, AVA bridges.
            return "AVA" if "LEO" in recent[:-1] else "LEO"
        return self._least_recent(memory, candidates)
