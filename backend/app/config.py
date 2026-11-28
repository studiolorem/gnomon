"""Settings, read from environment variables (and backend/.env in local development)."""

import os

from dotenv import load_dotenv

load_dotenv()


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default


def _bool(name: str, default: bool) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


ORACLE_MODEL = os.environ.get("ORACLE_MODEL", "claude-opus-5-5")
ORACLE_EFFORT = os.environ.get("ORACLE_EFFORT", "low")
ORACLE_MAX_TOKENS = _int("ORACLE_MAX_TOKENS", 4000)

# Kill switch: set ORACLE_ENABLED=false to stop all Claude calls instantly.
ORACLE_ENABLED = _bool("ORACLE_ENABLED", True)

QUESTIONS_PER_VISITOR_PER_DAY = _int("QUESTIONS_PER_VISITOR_PER_DAY", 3)
QUESTIONS_GLOBAL_PER_DAY = _int("QUESTIONS_GLOBAL_PER_DAY", 100)

MAX_QUESTION_CHARS = 500
MAX_HISTORY_MESSAGES = 6
MAX_HISTORY_MESSAGE_CHARS = 3000

# Comma-separated list of frontend origins allowed to call the API.
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()]

# Set to true only when running behind a proxy you trust (Render, Railway, etc.)
# so the visitor's real IP is read from X-Forwarded-For.
TRUST_PROXY = _bool("TRUST_PROXY", False)
