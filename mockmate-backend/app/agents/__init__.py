"""
Group Discussion agents.

    AvaAgent      ava_agent.py       Discussion Facilitator AI (seated left)
    LeoAgent      leo_agent.py       Analytical Thinker AI     (seated centre)
    MaxAgent      max_agent.py       Critical Challenger AI    (seated right)
    ModModerator  mod_moderator.py   Moderator — not seated
    AgentOrchestrator  agent_orchestrator.py  coordinates all four
"""
from .agent_orchestrator import AgentOrchestrator, orchestrator
from .ava_agent import AvaAgent
from .leo_agent import LeoAgent
from .max_agent import MaxAgent
from .mod_moderator import ModModerator

__all__ = ["AgentOrchestrator", "orchestrator", "AvaAgent", "LeoAgent", "MaxAgent", "ModModerator"]
