"""
Agent orchestrator — MOD's central coordination of AVA, LEO and MAX.

    turn manager  → which agent speaks next, and what kind of turn it is
    memory        → shared conversation context for that agent
    agent         → generates its own contribution with its own prompt

The orchestrator never lets two agents produce a turn at the same time:
callers (discussion_service) hold a per-discussion lock around next_turn().
"""
from ..services.group_discussion.conversation_memory import ConversationMemory
from ..services.group_discussion.turn_manager import TurnManager, TurnPlan
from .ava_agent import AvaAgent
from .base_agent import AgentReply, BaseAgent, TurnContext
from .leo_agent import LeoAgent
from .max_agent import MaxAgent
from .mod_moderator import ModModerator


class AgentOrchestrator:
    def __init__(self):
        self.moderator = ModModerator()
        self.agents: dict[str, BaseAgent] = {
            "MOD": self.moderator,
            "AVA": AvaAgent(),
            "LEO": LeoAgent(),
            "MAX": MaxAgent(),
        }

    def agent(self, agent_id: str) -> BaseAgent:
        return self.agents[agent_id]

    def plan(self, memory: ConversationMemory, remaining_seconds: int, max_agent_turns: int) -> TurnPlan | None:
        return TurnManager(max_agent_turns).plan(memory, remaining_seconds)

    def produce(self, plan: TurnPlan, memory: ConversationMemory, *, topic: dict, difficulty: str,
                remaining_seconds: int, duration_minutes: int, user_name: str) -> AgentReply:
        ctx = TurnContext(
            topic=topic,
            difficulty=difficulty,
            transcript=memory.transcript(),
            points_made=memory.points_made(),
            used_points=memory.used_point_keys(),
            respond_to=plan.respond_to,
            kind=plan.kind,
            remaining_seconds=remaining_seconds,
            duration_minutes=duration_minutes,
            user_name=user_name,
        )
        reply = self.agent(plan.speaker).respond(ctx)
        reply.kind = plan.kind
        return reply

    def profiles(self) -> list[dict]:
        return [
            {
                "id": agent.agent_id,
                "name": agent.display_name,
                "role": agent.role,
                "seated": agent.agent_id != "MOD",
                "voice": {"gemini": agent.voice.gemini_voice, **agent.voice.browser},
            }
            for agent in self.agents.values()
        ]


orchestrator = AgentOrchestrator()
