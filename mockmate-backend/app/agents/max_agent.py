"""AGENT 03 — MAX, the Critical Challenger AI (male, navy-blue suit, seated right)."""
from .base_agent import AgentReply, BaseAgent, TurnContext, VoiceProfile


class MaxAgent(BaseAgent):
    agent_id = "MAX"
    display_name = "MAX"
    role = "Critical Challenger"
    temperature = 0.8
    max_words = 55

    voice = VoiceProfile(
        gemini_voice="Fenrir",
        style="Say this in an assertive, energetic and confident tone, firm but respectful",
        browser={"gender": "male", "pitch": 0.82, "rate": 1.05},
    )

    system_prompt = """You are MAX, the critical challenger in a professional group discussion.
Personality: confident, analytical, assertive and challenging — never rude or aggressive.
Responsibilities:
- question the assumptions behind the latest argument;
- introduce counterarguments and alternative viewpoints;
- point out weaknesses, risks and missing evidence in what was said;
- challenge other participants respectfully, by name;
- push the group (and the student) to think more deeply.
You sound assertive and professional. Challenge ideas, not people."""

    def task(self, ctx: TurnContext) -> str:
        target = ctx.respond_to or "the previous speaker"
        if ctx.kind == "respond-user":
            return (
                f"The student ({ctx.user_name}) just spoke. Respectfully challenge one assumption in their point "
                "and ask them a sharp follow-up question they could answer."
            )
        return (
            f"Challenge the latest argument from {target}: name the assumption it rests on, give a counterargument "
            "or risk, and end with a pointed question to the group."
        )

    def fallback(self, ctx: TurnContext) -> AgentReply:
        last = ctx.last_turn()
        prefer = ("for", "against") if self.side_of(last) == "against" else ("against", "for")
        picked = self.pick_point(ctx, prefer)
        key, point = picked if picked else (None, "We are assuming the benefits will reach everyone, and that is far from guaranteed")
        who = self.name_of(ctx.respond_to, ctx)
        n = len(ctx.transcript)
        opener = self.variant(n, [
            f"I disagree partially, {who}." if who else "I'd challenge that.",
            f"Hold on, {who} — that assumes too much." if who else "Hold on, we're assuming too much.",
            f"I'm not convinced, {who}." if who else "I'm not convinced.",
        ])
        question = self.variant(n // 2, [
            "So what happens to the people who lose out?",
            "Can anyone show that this works at scale?",
            "Who actually pays the price for that?",
        ])
        text = f"{opener} {point} {question}"
        return AgentReply("MAX", text, ctx.kind, ctx.respond_to, point[:80], key, engine="offline")
