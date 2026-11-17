"""
AGENT 04 — MOD, the AI Moderator.

MOD is not seated at the table and has no character image. It speaks in
the transcript as the moderator: it opens the discussion, explains the
rules, invites the student, steers the group back on track and closes the
discussion. Which participant speaks next is decided by the orchestrator
(agent_orchestrator.py) using the turn manager; MOD voices those decisions.
"""
from .base_agent import AgentReply, BaseAgent, TurnContext, VoiceProfile


class ModModerator(BaseAgent):
    agent_id = "MOD"
    display_name = "MOD"
    role = "Moderator"
    temperature = 0.4

    voice = VoiceProfile(
        gemini_voice="Schedar",
        style="Say this as a neutral, clear and composed discussion moderator, at an even pace",
        browser={"gender": "female", "pitch": 1.0, "rate": 0.97},
    )

    system_prompt = """You are MOD, the neutral moderator of a professional group discussion.
You do not take sides. You keep the discussion fair, on topic and on time, invite quiet participants
and summarise fairly. You are brief, clear and composed."""

    # ------------------------------------------------------------------ fixed lines

    def intro(self, ctx: TurnContext) -> AgentReply:
        text = (
            f"Welcome to today's group discussion. Our topic is: {ctx.topic['title']} "
            f"You have {ctx.duration_minutes} minutes. At the table are Leo, our analytical thinker, "
            "Max, who will challenge every argument, and Ava, who keeps the discussion connected. "
            "Turn on your microphone whenever you want to speak — the floor is open to you at any time. "
            "Let's begin."
        )
        return AgentReply("MOD", text, "intro", None, None, engine="template")

    # ------------------------------------------------------------------ generated lines

    def task(self, ctx: TurnContext) -> str:
        if ctx.kind == "invite":
            return (
                f"The student ({ctx.user_name}) has not spoken for a while. In one or two sentences, summarise "
                "the current disagreement neutrally and invite them to share their view."
            )
        if ctx.kind == "steer":
            return (
                "In two sentences, briefly note where the discussion stands and steer it to an aspect of the "
                "topic that has not been covered yet. Do not take a side."
            )
        return (
            "Time is up. In three sentences, close the discussion: thank everyone, summarise the main "
            "arguments on each side neutrally, and mention the student's contribution if they made one."
        )

    def word_limit(self, ctx: TurnContext) -> int:
        return 70 if ctx.kind == "conclusion" else 45

    def length_rule(self, ctx: TurnContext) -> str:
        if ctx.kind == "conclusion":
            return "Three sentences, at most 70 words."
        return "One or two sentences, at most 45 words."

    def respond(self, ctx: TurnContext) -> AgentReply:
        if ctx.kind == "intro":
            return self.intro(ctx)
        return super().respond(ctx)

    def fallback(self, ctx: TurnContext) -> AgentReply:
        user_spoke = any(t["speaker"] == "USER" for t in ctx.transcript)
        if ctx.kind == "invite":
            text = (
                f"We have heard strong views on both sides. {ctx.user_name.capitalize()}, we'd like to hear from you — "
                "where do you stand, and why?"
            )
        elif ctx.kind == "steer":
            text = "Good points so far. Let's also consider the long-term impact — who benefits, and who bears the cost?"
        else:
            text = (
                "That brings us to the end of our time. Thank you all — we heard clear arguments on the benefits "
                "as well as the risks"
                + (", and your contributions added to the discussion." if user_spoke else ".")
                + " Your summary is being prepared."
            )
        return AgentReply("MOD", text, ctx.kind, "USER" if ctx.kind == "invite" else None, None, engine="offline")
