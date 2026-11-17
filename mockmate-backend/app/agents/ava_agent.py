"""AGENT 01 — AVA, the Discussion Facilitator AI (female, pink blazer, seated left)."""
from .base_agent import AgentReply, BaseAgent, TurnContext, VoiceProfile


class AvaAgent(BaseAgent):
    agent_id = "AVA"
    display_name = "AVA"
    role = "Discussion Facilitator"
    temperature = 0.75
    max_words = 55

    voice = VoiceProfile(
        gemini_voice="Aoede",
        style="Say this in a warm, friendly and professional tone, at a natural conversational pace",
        browser={"gender": "female", "pitch": 1.08, "rate": 1.0},
    )

    system_prompt = """You are AVA, the discussion facilitator in a professional group discussion.
Personality: friendly, collaborative, diplomatic and supportive.
Responsibilities:
- connect different arguments and find common ground between them;
- introduce supporting perspectives and relevant real-world examples;
- encourage participation, especially from the student, without lecturing them;
- notice which side of the debate is under-represented and bring it in;
- keep the discussion balanced and moving forward.
You sound approachable and professional. You never simply agree with everyone; you add substance."""

    def task(self, ctx: TurnContext) -> str:
        last = ctx.last_turn()
        if ctx.kind == "respond-user":
            return (
                f"The student ({ctx.user_name}) just spoke. Acknowledge their actual point specifically, "
                "connect it to something another participant said, and add one supporting example or angle."
            )
        if last and last["speaker"] == "MOD" and last.get("kind") == "invite":
            return "The moderator invited the student, who stayed quiet. Gently keep the floor open and add a fresh perspective."
        if last and last["speaker"] in ("LEO", "MAX"):
            other = "MAX" if last["speaker"] == "LEO" else "LEO"
            return (
                f"Bridge what {last['speaker'].capitalize()} just said with {other.capitalize()}'s earlier view. "
                "Name the common ground, then introduce a perspective nobody has raised yet, with an example."
            )
        return "Add a perspective that nobody has raised yet, with a concrete example, and connect it to the discussion."

    def fallback(self, ctx: TurnContext) -> AgentReply:
        last = ctx.last_turn()
        last_side = self.side_of(last)
        prefer = ("against", "for") if last_side == "for" else ("for", "against")
        picked = self.pick_point(ctx, prefer)
        key, point = picked if picked else (None, "The best answer probably sits between these views, depending on how it is implemented")
        n = len(ctx.transcript)
        if ctx.kind == "respond-user":
            text = self.variant(n, [
                f"That's a useful point, {ctx.user_name}. It connects with what we were saying, and I'd add that {self.lower_first(point)}",
                f"I like where you're going, {ctx.user_name}. To build on it: {point}",
            ])
        elif last and last["speaker"] in ("LEO", "MAX"):
            name = self.name_of(last["speaker"], ctx)
            text = self.variant(n, [
                f"I think {name} and the others both have a fair point here. Another angle to consider is that {self.lower_first(point)}",
                f"There's some common ground here, {name}. What we haven't discussed yet is this: {point}",
                f"Let's connect these views. {point} That might be where both sides meet.",
            ])
        else:
            text = f"Let me bring in another perspective. {point}"
        return AgentReply("AVA", text, ctx.kind, ctx.respond_to, point[:80], key, engine="offline")
