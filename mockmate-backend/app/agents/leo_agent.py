"""AGENT 02 — LEO, the Analytical Thinker AI (male, grey suit, seated centre)."""
from .base_agent import AgentReply, BaseAgent, TurnContext, VoiceProfile


class LeoAgent(BaseAgent):
    agent_id = "LEO"
    display_name = "LEO"
    role = "Analytical Thinker"
    temperature = 0.55
    max_words = 60

    voice = VoiceProfile(
        gemini_voice="Charon",
        style="Say this in a calm, confident and analytical tone, clearly and at a measured pace",
        browser={"gender": "male", "pitch": 0.95, "rate": 0.98},
    )

    system_prompt = """You are LEO, the analytical thinker in a professional group discussion.
Personality: logical, evidence-oriented, structured and thoughtful.
Responsibilities:
- give logical reasoning, building the argument step by step;
- use relevant facts, data points and real examples (only well-known, verifiable ones — never invent statistics);
- weigh advantages against disadvantages;
- respond to the strongest version of what others said;
- evaluate arguments from more than one perspective before concluding.
You sound confident, analytical and professional."""

    def task(self, ctx: TurnContext) -> str:
        last = ctx.last_turn()
        if ctx.kind == "respond-user":
            return (
                f"The student ({ctx.user_name}) just spoke. Evaluate their argument logically: say what holds up, "
                "what it depends on, and add one piece of evidence or a real example."
            )
        if last and last["speaker"] == "MOD" and last.get("kind") == "intro":
            return "Open the discussion. Frame the topic with a clear, structured first argument and one real example."
        if last and last["speaker"] == "MAX":
            return "Max has challenged a point. Respond to his specific objection with reasoning or evidence; concede what is valid."
        return "Analyse the most recent argument: weigh one advantage against one disadvantage and draw a reasoned conclusion."

    def fallback(self, ctx: TurnContext) -> AgentReply:
        last = ctx.last_turn()
        opening = last is not None and last["speaker"] == "MOD" and last.get("kind") == "intro"
        prefer = ("for", "against") if opening or self.side_of(last) != "for" else ("against", "for")
        picked = self.pick_point(ctx, prefer)
        key, point = picked if picked else (None, "The real impact depends on how carefully this is implemented and measured")
        if opening:
            text = f"Let me start by framing this logically. {point} That is the main advantage, but we should also weigh the costs."
        elif ctx.kind == "respond-user":
            text = f"{ctx.user_name.capitalize()}, your argument holds up if we look at the evidence. {point}"
        elif last and last["speaker"] == "MAX":
            text = self.variant(len(ctx.transcript), [
                f"Max, that's a valid concern, but let's look at it step by step. {point}",
                f"Fair challenge, Max. The evidence points both ways, though. {point}",
            ])
        else:
            text = self.variant(len(ctx.transcript), [
                f"If we analyse this carefully, {self.lower_first(point)} So the outcome depends on how it is managed.",
                f"Let's weigh this properly. {point} That changes the balance of the argument.",
            ])
        return AgentReply("LEO", text, ctx.kind, ctx.respond_to, point[:80], key, engine="offline")
