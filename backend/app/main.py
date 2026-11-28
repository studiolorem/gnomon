"""Gnomon API."""

from __future__ import annotations

import json
import logging
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from . import config
from .astro import BirthDetails, calculate, chart_for_prompt
from .geocode import search_places
from .limits import limiter
from .oracle import OracleError, stream_answer

log = logging.getLogger("gnomon")

app = FastAPI(title="Gnomon API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Visitor-Id"],
)


def _client_ip(request: Request) -> str:
    if config.TRUST_PROXY:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _visitor_id(request: Request) -> Optional[str]:
    vid = request.headers.get("x-visitor-id", "").strip()
    return vid[:64] or None


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/places")
async def places(q: str = Query(min_length=2, max_length=100)):
    try:
        return {"places": await search_places(q)}
    except Exception:
        log.exception("place search failed")
        raise HTTPException(502, "Place search is unavailable right now.")


@app.post("/api/chart")
def chart(birth: BirthDetails):
    try:
        return calculate(birth)
    except Exception:
        log.exception("chart calculation failed")
        raise HTTPException(400, "Couldn't calculate a chart for those birth details.")


@app.get("/api/quota")
def quota(request: Request):
    return limiter.remaining(_client_ip(request), _visitor_id(request))


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=config.MAX_HISTORY_MESSAGE_CHARS)


class OracleRequest(BaseModel):
    birth: BirthDetails
    question: str = Field(min_length=2, max_length=config.MAX_QUESTION_CHARS)
    history: list[Turn] = Field(default_factory=list, max_length=20)


def _sse(event: dict) -> str:
    return f"data: {json.dumps(event)}\n\n"


@app.post("/api/oracle")
async def oracle(req: OracleRequest, request: Request):
    if not config.ORACLE_ENABLED:
        raise HTTPException(503, "The oracle is resting. Please come back later.")

    ip, vid = _client_ip(request), _visitor_id(request)
    blocked = limiter.try_consume(ip, vid)
    if blocked == "global_limit":
        raise HTTPException(429, "The oracle has answered all it can for today. It rests until tomorrow.")
    if blocked == "visitor_limit":
        raise HTTPException(429, "You've asked all your questions for today. The oracle rests until tomorrow.")

    try:
        chart_text = chart_for_prompt(calculate(req.birth, include_wheel=False))
    except Exception:
        limiter.refund(ip, vid)
        log.exception("chart calculation failed")
        raise HTTPException(400, "Couldn't calculate a chart for those birth details.")

    history = [t.model_dump() for t in req.history]

    async def events():
        try:
            async for chunk in stream_answer(chart_text, history, req.question.strip()):
                yield _sse({"type": "text", "text": chunk})
            yield _sse({"type": "done", **limiter.remaining(ip, vid)})
        except OracleError as e:
            limiter.refund(ip, vid)
            log.warning("oracle error: %s", e.__cause__ or e)
            yield _sse({"type": "error", "message": str(e)})

    return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})
