from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP

import pytest

from app.core.pricing import MODEL_CATALOG, calculate_step_cost, evaluate_context_cliff

HAIKU_SWEEP_TOKENS = [
    92_000,   # Exact 92% safe boundary (100_000 * 0.92 = 92_000)
    92_001,   # Immediate trigger above 92% boundary
    93_500,
    95_000,
    98_000,
    99_999,
    100_000,  # Exact cliff threshold (multiplier still 1x, guard active)
    100_001,  # Immediate 5x cliff jump
    102_500,
    105_000,
    110_000,
    115_000,
    120_000,
]

GPT56_SWEEP_TOKENS = [
    250_000,  # Below 92% boundary (272_000 * 0.92 = 250_240)
    250_240,  # Exact 92% safe boundary
    250_241,  # Immediate trigger above 92% boundary
    255_000,
    260_000,
    268_000,
    272_000,  # Exact cliff threshold (multiplier still 1x, guard active)
    272_001,  # Immediate 2x cliff jump
    275_000,
    280_000,
    288_000,
    295_000,
    300_000,
]


@pytest.mark.parametrize("prompt_tokens", HAIKU_SWEEP_TOKENS, ids=[f"haiku_{t}" for t in HAIKU_SWEEP_TOKENS])
def test_haiku_5_5_context_cliff_guard_92k_to_120k(prompt_tokens: int) -> None:
    """
    Verifies Haiku 5.5 Context-Cliff Guard across the 92K–120K band using exact Decimal math.
    """
    output_tokens = 1_000
    triggered, action, raw_cost, guarded_cost = evaluate_context_cliff(
        "claude-haiku-5-5", prompt_tokens, output_tokens
    )

    tier = MODEL_CATALOG["claude-haiku-5-5"]
    expected_mult = Decimal("5.0") if prompt_tokens > 100_000 else Decimal("1.0")
    expected_raw = (
        (Decimal(prompt_tokens) / Decimal("1000000")) * tier.input_per_1m * expected_mult
        + (Decimal(output_tokens) / Decimal("1000000")) * tier.output_per_1m * expected_mult
    ).quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP)

    assert raw_cost == expected_raw

    if prompt_tokens <= 92_000:
        assert triggered is False
        assert action == "WITHIN_SAFE_CONTEXT_BAND"
        assert guarded_cost == raw_cost
    else:
        assert triggered is True
        assert "CLIFF_GUARD_TRIGGERED" in action
        assert "88,000" in action
        assert guarded_cost < raw_cost
        # Guarded cost stays constant at compacted 88K tokens with 78% prefix cache
        expected_guarded = calculate_step_cost("claude-haiku-5-5", 88_000, output_tokens, int(88_000 * 0.78))
        assert guarded_cost == expected_guarded
        if prompt_tokens > 100_000:
            # Past 100K cliff, guard prevents at least 80% cost explosion
            assert guarded_cost < raw_cost * Decimal("0.20")


@pytest.mark.parametrize("prompt_tokens", GPT56_SWEEP_TOKENS, ids=[f"gpt56_{t}" for t in GPT56_SWEEP_TOKENS])
def test_gpt_5_6_context_cliff_guard_250k_to_300k(prompt_tokens: int) -> None:
    """
    Verifies GPT-5.6 Context-Cliff Guard across the 250K–300K band using exact Decimal math.
    """
    output_tokens = 1_000
    triggered, action, raw_cost, guarded_cost = evaluate_context_cliff(
        "gpt-5-6", prompt_tokens, output_tokens
    )

    tier = MODEL_CATALOG["gpt-5-6"]
    expected_mult = Decimal("2.0") if prompt_tokens > 272_000 else Decimal("1.0")
    expected_raw = (
        (Decimal(prompt_tokens) / Decimal("1000000")) * tier.input_per_1m * expected_mult
        + (Decimal(output_tokens) / Decimal("1000000")) * tier.output_per_1m * expected_mult
    ).quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP)

    assert raw_cost == expected_raw

    if prompt_tokens <= 250_240:
        assert triggered is False
        assert action == "WITHIN_SAFE_CONTEXT_BAND"
        assert guarded_cost == raw_cost
    else:
        assert triggered is True
        assert "CLIFF_GUARD_TRIGGERED" in action
        assert "239,360" in action
        assert guarded_cost < raw_cost
        expected_guarded = calculate_step_cost("gpt-5-6", 239_360, output_tokens, int(239_360 * 0.78))
        assert guarded_cost == expected_guarded
        if prompt_tokens > 272_000:
            # Past 272K 2x cliff, guard avoids >80% of uncompacted uncached cost
            assert guarded_cost < raw_cost * Decimal("0.20")


@pytest.mark.parametrize(
    "model_id,prompt_tokens",
    [
        ("owned-8b-specialist", 150_000),
        ("claude-sonnet-5-5", 150_000),
        ("claude-opus-5-5", 280_000),
        ("claude-fable-5-2", 300_000),
    ],
)
def test_non_cliff_models_remain_within_safe_band(model_id: str, prompt_tokens: int) -> None:
    triggered, action, raw_cost, guarded_cost = evaluate_context_cliff(model_id, prompt_tokens, 1_000)
    assert triggered is False
    assert action == "WITHIN_SAFE_CONTEXT_BAND"
    assert guarded_cost == raw_cost
    assert raw_cost > Decimal("0")
