from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, Optional, Tuple


@dataclass(frozen=True)
class ModelTier:
    model_id: str
    display_name: str
    input_per_1m: Decimal
    output_per_1m: Decimal
    cache_read_per_1m: Decimal
    base_latency_ms: int
    base_accuracy: float
    cliff_tokens: Optional[int] = None
    cliff_multiplier: Decimal = Decimal("1.0")


MODEL_CATALOG: Dict[str, ModelTier] = {
    "owned-8b-specialist": ModelTier(
        model_id="owned-8b-specialist",
        display_name="Adaption Owned 8B Specialist",
        input_per_1m=Decimal("0.03"),
        output_per_1m=Decimal("0.09"),
        cache_read_per_1m=Decimal("0.003"),
        base_latency_ms=320,
        base_accuracy=0.945,
    ),
    "claude-haiku-5-5": ModelTier(
        model_id="claude-haiku-5-5",
        display_name="Claude Haiku 5.5",
        input_per_1m=Decimal("0.10"),
        output_per_1m=Decimal("0.50"),
        cache_read_per_1m=Decimal("0.01"),
        base_latency_ms=480,
        base_accuracy=0.895,
        cliff_tokens=100_000,
        cliff_multiplier=Decimal("5.0"),
    ),
    "claude-sonnet-5-5": ModelTier(
        model_id="claude-sonnet-5-5",
        display_name="Claude Sonnet 5.5",
        input_per_1m=Decimal("2.00"),
        output_per_1m=Decimal("10.00"),
        cache_read_per_1m=Decimal("0.10"),
        base_latency_ms=1150,
        base_accuracy=0.952,
    ),
    "claude-opus-5-5": ModelTier(
        model_id="claude-opus-5-5",
        display_name="Claude Opus 5.5",
        input_per_1m=Decimal("4.00"),
        output_per_1m=Decimal("20.00"),
        cache_read_per_1m=Decimal("0.20"),
        base_latency_ms=2400,
        base_accuracy=0.968,
    ),
    "claude-fable-5-2": ModelTier(
        model_id="claude-fable-5-2",
        display_name="Claude Fable 5.2",
        input_per_1m=Decimal("8.00"),
        output_per_1m=Decimal("40.00"),
        cache_read_per_1m=Decimal("0.20"),
        base_latency_ms=3800,
        base_accuracy=0.975,
    ),
    "gpt-5-6": ModelTier(
        model_id="gpt-5-6",
        display_name="GPT-5.6",
        input_per_1m=Decimal("2.50"),
        output_per_1m=Decimal("12.50"),
        cache_read_per_1m=Decimal("0.25"),
        base_latency_ms=1350,
        base_accuracy=0.960,
        cliff_tokens=272_000,
        cliff_multiplier=Decimal("2.0"),
    ),
}

ONE_MILLION = Decimal("1000000")


def calculate_step_cost(
    model_id: str,
    input_tokens: int,
    output_tokens: int,
    cached_input_tokens: int = 0,
) -> Decimal:
    """Exact Decimal cost calculation honoring Dec 2026 prompt-cache and context cliffs."""
    tier = MODEL_CATALOG[model_id]
    uncached_in = max(0, input_tokens - cached_input_tokens)
    multiplier = Decimal("1.0")
    if tier.cliff_tokens is not None and input_tokens > tier.cliff_tokens:
        multiplier = tier.cliff_multiplier

    in_cost = (Decimal(uncached_in) / ONE_MILLION) * tier.input_per_1m * multiplier
    cache_cost = (
        (Decimal(cached_input_tokens) / ONE_MILLION)
        * tier.cache_read_per_1m
        * multiplier
    )
    out_cost = (Decimal(output_tokens) / ONE_MILLION) * tier.output_per_1m * multiplier
    return (in_cost + cache_cost + out_cost).quantize(
        Decimal("0.000001"), rounding=ROUND_HALF_UP
    )


def evaluate_context_cliff(
    model_id: str, prompt_tokens: int, output_tokens: int = 1000
) -> Tuple[bool, str, Decimal, Decimal]:
    """
    Deterministic Context-Cliff Guard.
    Detects Haiku 5.5 100K (5x rate / 5.5x step jump at 95K->105K) & GPT-5.6 272K cliffs.
    Returns: (cliff_triggered, action, raw_cost, guarded_cost)
    """
    tier = MODEL_CATALOG[model_id]
    raw_cost = calculate_step_cost(model_id, prompt_tokens, output_tokens, 0)

    if tier.cliff_tokens is not None and prompt_tokens > int(tier.cliff_tokens * 0.92):
        # Deterministically compress context to 88% of cliff boundary via prefix compaction
        compacted_tokens = int(tier.cliff_tokens * 0.88)
        guarded_cost = calculate_step_cost(
            model_id, compacted_tokens, output_tokens, cached_input_tokens=int(compacted_tokens * 0.78)
        )
        action = (
            f"CLIFF_GUARD_TRIGGERED: {tier.display_name} approaching/exceeding "
            f"{tier.cliff_tokens:,} token cliff ({prompt_tokens:,} tokens). "
            f"Compacted context to {compacted_tokens:,} tokens with prefix cache preserved."
        )
        return True, action, raw_cost, guarded_cost

    return False, "WITHIN_SAFE_CONTEXT_BAND", raw_cost, raw_cost