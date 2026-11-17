"""
BaseAgent — what every Group Discussion agent shares.

Each concrete agent (AVA, LEO, MAX and the MOD moderator) lives in its own
file and supplies:

  • its own system prompt and personality
  • its own responsibilities (`task()` — what it should do on this turn)
  • its own voice (`VoiceProfile`)
  • its own offline behaviour (`fallback()` — used only when Gemini is
    not configured or a request fails)

The shared part is the mechanics: building the prompt from the shared
conversation context, calling the existing Gemini client, validating the
reply and keeping it short enough to speak.
"""
from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field

from ..ai import gemini

logger = logging.getLogger("mockmate.gd.agents")

SPEAKERS = ("MOD", "AVA", "LEO", "MAX", "USER")
PANEL = ("AVA", "LEO", "MAX")


@dataclass(frozen=True)
class VoiceProfile:
    """How an agent sounds.

    gemini_voice  prebuilt Gemini TTS voice name
    style         spoken-delivery instruction given to the TTS model
    browser       hints for the browser speech fallback (gender, pitch, rate)
    """

    gemini_voice: str
    style: str
    browser: dict = field(default_factory=dict)


@dataclass
class TurnContext:
    """The shared conversation state an agent reasons over."""

    topic: dict
    difficulty: str
    transcript: list[dict]  # [{speaker, text, kind}] committed turns, oldest first
    points_made: dict[str, list[str]]  # speaker → short summaries of points already made
    used_points: set[str]  # fallback point keys already spoken ("for:2")
    respond_to: str | None = None  # speaker this turn should react to
    kind: str = "contribution"  # contribution | respond-user | intro | invite | steer | conclusion
    remaining_seconds: int = 0
    duration_minutes: int = 10
    user_name: str = "you"

    def last_turn(self, speaker: str | None = None) -> dict | None:
        for turn in reversed(self.transcript):
            if speaker is None or turn["speaker"] == speaker:
                return turn
        return None

    def transcript_text(self, limit: int = 14) -> str:
        names = {"USER": f"{self.user_name.upper()} (the student)"}
        lines = [f"{names.get(t['speaker'], t['speaker'])}: {t['text']}" for t in self.transcript[-limit:]]
        return "\n".join(lines) or "(nobody has spoken yet)"


@dataclass
class AgentReply:
    speaker: str
    text: str
    kind: str
    responds_to: str | None = None
    point: str | None = None
    point_key: str | None = None  # set by offline fallbacks
    engine: str = "gemini"

    def to_meta(self) -> dict:
        return {"respondsTo": self.responds_to, "point": self.point, "pointKey": self.point_key, "engine": self.engine}


_WORD = re.compile(r"\S+")


def clamp_words(text: str, limit: int) -> str:
    """Trims to `limit` words, ending on a full sentence where possible."""
    words = _WORD.findall(text)
    if len(words) <= limit:
        return text.strip()
    clipped = " ".join(words[:limit])
    end = max(clipped.rfind("."), clipped.rfind("?"), clipped.rfind("!"))
    if end > len(clipped) * 0.5:
        return clipped[: end + 1]
    return clipped.rstrip(",;:") + "."


def clean_spoken_text(text: str, speaker: str) -> str:
    text = re.sub(r"[*_#`>\[\]]", "", text or "")
    text = re.sub(r"\([^)]*\)", "", text)  # stage directions such as (smiles)
    text = re.sub(rf"^\s*{speaker}\s*[:\-–]\s*", "", text, flags=re.I)
    text = text.strip().strip('"“”').strip()
    return re.sub(r"\s+", " ", text)


class BaseAgent:
    """Common behaviour. Subclasses set the class attributes and override task()/fallback()."""

    agent_id: str = ""
    display_name: str = ""
    role: str = ""
    system_prompt: str = ""
    voice: VoiceProfile
    temperature: float = 0.7
    max_words: int = 60

    # ---------------------------------------------------------------- per-agent hooks

    def task(self, ctx: TurnContext) -> str:  # pragma: no cover - overridden
        raise NotImplementedError

    def fallback(self, ctx: TurnContext) -> AgentReply:  # pragma: no cover - overridden
        raise NotImplementedError

    # ---------------------------------------------------------------- shared mechanics

    def build_prompt(self, ctx: TurnContext) -> str:
        topic = ctx.topic
        already = []
        for speaker, points in ctx.points_made.items():
            for point in points[-6:]:
                already.append(f"- {speaker}: {point}")
        return f"""{self.system_prompt}

You are taking part in a spoken mock group discussion that helps a college student practise for placement GDs.
Seated participants: AVA (facilitator), LEO (analytical thinker), MAX (critical challenger) and the student ({ctx.user_name}).
MOD is the moderator and is not seated.

TOPIC: {topic['title']}
BACKGROUND: {topic.get('context', '')}
LEVEL: {ctx.difficulty}
TIME LEFT: about {max(0, ctx.remaining_seconds) // 60} min {max(0, ctx.remaining_seconds) % 60} s

TRANSCRIPT SO FAR (oldest first):
{ctx.transcript_text()}

POINTS ALREADY MADE — do not repeat them:
{chr(10).join(already) or '- none yet'}

YOUR TASK NOW: {self.task(ctx)}

RULES
- Speak as {self.display_name}, in the first person, in natural spoken English.
- {self.length_rule(ctx)}
- React to what was actually said; refer to people by name when you respond to them.
- Bring something new: a reason, an example, a consequence or a question.
- No lists, no markdown, no stage directions, no emojis. Do not start with your own name.
- Stay on the topic. Be respectful even when you disagree.

Reply with JSON only:
{{"text": "what you say", "respondsTo": "AVA|LEO|MAX|USER|MOD|null", "point": "your new point in at most 12 words"}}"""

    def word_limit(self, ctx: TurnContext) -> int:
        return self.max_words

    def length_rule(self, ctx: TurnContext) -> str:
        return f"Two or three short sentences, at most {self.word_limit(ctx)} words in total."

    def respond(self, ctx: TurnContext) -> AgentReply:
        data = gemini.generate_json(self.build_prompt(ctx), temperature=self.temperature)
        reply = self._validate(data, ctx)
        if reply is None:
            reply = self.fallback(ctx)
        reply.text = clamp_words(clean_spoken_text(reply.text, self.agent_id), self.word_limit(ctx) + 10)
        return reply

    def _validate(self, data, ctx: TurnContext) -> AgentReply | None:
        if not isinstance(data, dict):
            return None
        text = clean_spoken_text(str(data.get("text", "")), self.agent_id)
        if len(text.split()) < 4:
            return None
        responds_to = str(data.get("respondsTo") or "").upper() or None
        if responds_to not in SPEAKERS:
            responds_to = ctx.respond_to
        point = str(data.get("point") or "").strip()[:120] or None
        return AgentReply(self.agent_id, text, ctx.kind, responds_to, point, engine="gemini")

    # ---------------------------------------------------------------- helpers for fallbacks

    @staticmethod
    def pick_point(ctx: TurnContext, prefer: tuple[str, ...]) -> tuple[str, str] | None:
        """Next unused topic point, trying the sides in `prefer` order. Returns (key, text)."""
        for side in prefer:
            for index, text in enumerate(ctx.topic.get(side, [])):
                key = f"{side}:{index}"
                if key not in ctx.used_points:
                    return key, text
        return None

    @staticmethod
    def side_of(turn: dict | None) -> str | None:
        key = (turn or {}).get("meta", {}).get("pointKey") or ""
        return key.split(":")[0] if ":" in key else None

    @staticmethod
    def variant(seed: int, options: list[str]) -> str:
        return options[seed % len(options)]

    @staticmethod
    def lower_first(text: str) -> str:
        return text[:1].lower() + text[1:] if text else text

    @staticmethod
    def name_of(speaker: str | None, ctx: TurnContext) -> str:
        if speaker == "USER":
            return ctx.user_name
        return speaker.capitalize() if speaker else ""
