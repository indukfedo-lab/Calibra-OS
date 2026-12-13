from __future__ import annotations

import asyncio
import json
import os
import time
from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import date
from typing import Any, Deque, Dict, List, Optional

import httpx


@dataclass
class GroqCallResult:
    ok: bool
    live: bool
    model: str
    content: str
    parsed_json: Optional[Dict[str, Any]]
    prompt_tokens: int
    completion_tokens: int
    cached_tokens: int
    latency_ms: int
    error: Optional[str] = None


class ProductionGuard:
    """In-process per-IP sliding window rate limiter + daily live-call budget cap."""

    def __init__(self) -> None:
        self.ip_hits: Dict[str, Deque[float]] = defaultdict(deque)
        self.budget_day: date = date.today()
        self.live_calls_today: int = 0

    def check_rate_limit(self, client_ip: str) -> bool:
        limit = int(os.getenv("CALIBRA_RATE_LIMIT_PER_MIN", "20"))
        now = time.monotonic()
        q = self.ip_hits[client_ip]
        while q and now - q[0] > 60.0:
            q.popleft()
        if len(q) >= limit:
            return False
        q.append(now)
        return True

    def consume_daily_budget(self) -> bool:
        today = date.today()
        if today != self.budget_day:
            self.budget_day = today
            self.live_calls_today = 0
        cap = int(os.getenv("CALIBRA_DAILY_MAX_LIVE_CALLS", "250"))
        if self.live_calls_today >= cap:
            return False
        self.live_calls_today += 1
        return True


production_guard = ProductionGuard()


class GroqMultiTierClient:
    """
    Async multi-tier Groq client:
      - Worker tier     : openai/gpt-oss-20b  (~1000 tps)
      - Escalation tier : openai/gpt-oss-120b (~500 tps)
    """

    def __init__(self) -> None:
        self.base_url = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").rstrip("/")
        self.worker_model = os.getenv("GROQ_WORKER_MODEL", "openai/gpt-oss-20b")
        self.escalation_model = os.getenv("GROQ_ESCALATION_MODEL", "openai/gpt-oss-120b")

    @property
    def is_live_configured(self) -> bool:
        return bool(os.getenv("GROQ_API_KEY", "").strip()) and os.getenv("CALIBRA_LIVE_LLM", "true").lower() == "true"

    async def complete_json(
        self,
        messages: List[Dict[str, str]],
        tier: str = "worker",
        max_tokens: int = 400,
    ) -> GroqCallResult:
        model = self.escalation_model if tier == "escalation" else self.worker_model
        api_key = os.getenv("GROQ_API_KEY", "").strip()

        if not api_key or not self.is_live_configured:
            return GroqCallResult(
                ok=False,
                live=False,
                model=model,
                content="",
                parsed_json=None,
                prompt_tokens=0,
                completion_tokens=0,
                cached_tokens=0,
                latency_ms=0,
                error="GROQ_API_KEY_NOT_SET",
            )

        if not production_guard.consume_daily_budget():
            return GroqCallResult(
                ok=False,
                live=False,
                model=model,
                content="",
                parsed_json=None,
                prompt_tokens=0,
                completion_tokens=0,
                cached_tokens=0,
                latency_ms=0,
                error="DAILY_LIVE_BUDGET_CAP_REACHED",
            )

        url = f"{self.base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }
        body = {
            "model": model,
            "messages": messages,
            "temperature": 0.1,
            "max_tokens": max_tokens,
            "response_format": {"type": "json_object"},
        }

        last_err = "UNKNOWN"
        for attempt in range(3):
            t0 = time.perf_counter()
            try:
                async with httpx.AsyncClient(timeout=25.0) as client:
                    resp = await client.post(url, headers=headers, json=body)
                lat_ms = int((time.perf_counter() - t0) * 1000)

                if resp.status_code == 429:
                    await asyncio.sleep(1.5 * (attempt + 1))
                    last_err = "GROQ_RATE_LIMIT_429"
                    continue
                if resp.status_code >= 400:
                    return GroqCallResult(
                        ok=False,
                        live=True,
                        model=model,
                        content=resp.text[:300],
                        parsed_json=None,
                        prompt_tokens=0,
                        completion_tokens=0,
                        cached_tokens=0,
                        latency_ms=lat_ms,
                        error=f"HTTP_{resp.status_code}",
                    )

                data = resp.json()
                content = data["choices"][0]["message"]["content"] or ""
                usage = data.get("usage", {})
                prompt_details = usage.get("prompt_tokens_details") or {}

                parsed = None
                try:
                    parsed = json.loads(content)
                except json.JSONDecodeError:
                    parsed = None

                return GroqCallResult(
                    ok=True,
                    live=True,
                    model=model,
                    content=content,
                    parsed_json=parsed,
                    prompt_tokens=int(usage.get("prompt_tokens", 0)),
                    completion_tokens=int(usage.get("completion_tokens", 0)),
                    cached_tokens=int(prompt_details.get("cached_tokens", 0)),
                    latency_ms=lat_ms,
                )
            except Exception as exc:
                last_err = str(exc)
                await asyncio.sleep(0.8 * (attempt + 1))

        return GroqCallResult(
            ok=False,
            live=True,
            model=model,
            content="",
            parsed_json=None,
            prompt_tokens=0,
            completion_tokens=0,
            cached_tokens=0,
            latency_ms=0,
            error=last_err,
        )


groq_client = GroqMultiTierClient()