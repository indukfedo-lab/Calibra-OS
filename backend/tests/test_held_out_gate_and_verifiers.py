from __future__ import annotations

import pytest

from app.core.dual_loop import DualLoopContinualEngine
from app.core.verifiers import run_deterministic_gate

# 20 distinct regression scenarios (all with held_out_delta < 0, from severe -0.15 down to -0.00001)
NEGATIVE_HELD_OUT_DELTA_CASES = [
    ("cand-neg-01", "distilled_8b_model", 0.900, 0.995, 0.950, 0.800, 0.98),
    ("cand-neg-02", "distilled_8b_model", 0.910, 0.990, 0.948, 0.901, 0.97),
    ("cand-neg-03", "distilled_8b_model", 0.880, 0.970, 0.940, 0.910, 0.96),
    ("cand-neg-04", "distilled_8b_model", 0.890, 0.960, 0.935, 0.920, 0.95),
    ("cand-neg-05", "distilled_8b_model", 0.920, 0.985, 0.950, 0.940, 0.99),
    ("cand-neg-06", "distilled_8b_model", 0.915, 0.980, 0.960, 0.955, 0.96),
    ("cand-neg-07", "distilled_8b_model", 0.905, 0.975, 0.950, 0.948, 0.95),
    ("cand-neg-08", "distilled_8b_model", 0.912, 0.978, 0.950, 0.949, 0.94),
    ("cand-neg-09", "distilled_8b_model", 0.930, 0.992, 0.9500, 0.9499, 0.99),
    ("cand-neg-10", "distilled_8b_model", 0.940, 0.999, 0.95000, 0.94999, 0.99),
    ("cand-neg-11", "ace_playbook", 0.850, 0.980, 0.920, 0.880, 0.96),
    ("cand-neg-12", "ace_playbook", 0.870, 0.965, 0.930, 0.905, 0.95),
    ("cand-neg-13", "ace_playbook", 0.890, 0.955, 0.940, 0.925, 0.94),
    ("cand-neg-14", "ace_playbook", 0.900, 0.950, 0.945, 0.938, 0.93),
    ("cand-neg-15", "ace_playbook", 0.910, 0.960, 0.952, 0.947, 0.97),
    ("cand-neg-16", "ace_playbook", 0.920, 0.972, 0.960, 0.958, 0.98),
    ("cand-neg-17", "ace_playbook", 0.925, 0.980, 0.955, 0.954, 0.95),
    ("cand-neg-18", "ace_playbook", 0.930, 0.988, 0.9650, 0.9645, 0.96),
    ("cand-neg-19", "ace_playbook", 0.935, 0.991, 0.9700, 0.9699, 0.99),
    ("cand-neg-20", "ace_playbook", 0.940, 0.995, 0.97000, 0.96996, 0.99),
]


@pytest.mark.parametrize(
    "cid,ctype,tr_before,tr_after,ho_before,ho_after,judge",
    NEGATIVE_HELD_OUT_DELTA_CASES,
    ids=[c[0] for c in NEGATIVE_HELD_OUT_DELTA_CASES],
)
def test_held_out_gate_strictly_rejects_any_negative_delta(
    cid: str,
    ctype: str,
    tr_before: float,
    tr_after: float,
    ho_before: float,
    ho_after: float,
    judge: float,
) -> None:
    dl = DualLoopContinualEngine()
    decision = dl.evaluate_held_out_promotion_gate(
        candidate_id=cid,
        candidate_type=ctype,
        train_before=tr_before,
        train_after=tr_after,
        held_out_before=ho_before,
        held_out_after=ho_after,
        cross_model_judge_score=judge,
    )
    assert decision.promoted is False
    assert decision.gitops_pr_required is False
    assert "HONEST_GATE_REJECTION" in decision.verdict_reason


@pytest.mark.parametrize(
    "cid,ho_before,ho_after,judge,expected_promoted",
    [
        ("cand-pass-zero-delta", 0.950, 0.950, 0.92, True),
        ("cand-pass-small-gain", 0.948, 0.949, 0.94, True),
        ("cand-pass-strong-gain", 0.948, 0.972, 0.98, True),
        ("cand-fail-judge-091", 0.948, 0.970, 0.91, False),
        ("cand-fail-judge-085", 0.940, 0.965, 0.85, False),
        ("cand-fail-judge-0919", 0.948, 0.960, 0.919, False),
    ],
    ids=lambda x: str(x),
)
def test_held_out_gate_promotion_and_judge_floor_boundaries(
    cid: str,
    ho_before: float,
    ho_after: float,
    judge: float,
    expected_promoted: bool,
) -> None:
    dl = DualLoopContinualEngine()
    decision = dl.evaluate_held_out_promotion_gate(
        candidate_id=cid,
        candidate_type="distilled_8b_model",
        train_before=0.910,
        train_after=0.970,
        held_out_before=ho_before,
        held_out_after=ho_after,
        cross_model_judge_score=judge,
    )
    assert decision.promoted is expected_promoted
    assert decision.gitops_pr_required is expected_promoted


@pytest.mark.parametrize(
    "payload,req_fields,doc,quote,triplet,should_pass,expected_err",
    [
        (
            {"step": "cpi", "verified": True},
            {"step": str, "verified": bool},
            "Annual CPI adjustment of 4.5% effective January 1 on $120,000.00.",
            "CPI adjustment of 4.5% effective January 1",
            ("125400.00", "120000.00", "5400.00"),
            True,
            "",
        ),
        (
            {"step": "cpi", "verified": True},
            {"step": str, "verified": bool},
            "Annual   CPI\nadjustment  of 4.5%",
            "Annual CPI adjustment of 4.5%",
            ("100.10", "100.00", "0.10"),
            True,
            "",
        ),
        (
            {"step": "cpi"},
            {"step": str, "verified": bool},
            None,
            None,
            None,
            False,
            "SCHEMA_MISSING_FIELD",
        ),
        (
            {"step": "cpi", "verified": "yes"},
            {"step": str, "verified": bool},
            None,
            None,
            None,
            False,
            "SCHEMA_TYPE_MISMATCH",
        ),
        (
            {"step": "cpi"},
            {"step": str},
            None,
            None,
            ("125400.00", "120000.00", "5399.99"),
            False,
            "MATH_VARIANCE_MISMATCH",
        ),
        (
            {"step": "cpi"},
            {"step": str},
            None,
            None,
            ("125400.00", "not_a_number", "5400.00"),
            False,
            "MATH_INVALID_DECIMAL_FORMAT",
        ),
        (
            {"step": "cpi"},
            {"step": str},
            "SOC 2 Policy CC7.2 requires dual approval.",
            "SOC 2 Policy CC7.2 allows single approval.",
            None,
            False,
            "CITATION_SPAN_NOT_FOUND_VERBATIM",
        ),
        (
            {"step": "cpi"},
            {"step": str},
            "SOC 2 Policy CC7.2 requires dual approval.",
            "   ",
            None,
            False,
            "CITATION_SPAN_NOT_FOUND_VERBATIM",
        ),
        (
            {"step": "cpi"},
            {"step": str},
            None,
            None,
            ("0.30", "0.10", "0.20"),
            True,
            "",
        ),
        (
            {"step": "cpi"},
            {"step": str},
            None,
            None,
            ("999999999.99", "0.01", "999999999.98"),
            True,
            "",
        ),
    ],
)
def test_deterministic_verifier_gate_matrix(
    payload: dict,
    req_fields: dict,
    doc: str | None,
    quote: str | None,
    triplet: tuple[str, str, str] | None,
    should_pass: bool,
    expected_err: str,
) -> None:
    verdict = run_deterministic_gate(
        payload=payload,
        required_fields=req_fields,
        source_document=doc,
        cited_quote=quote,
        math_triplet=triplet,
    )
    assert verdict.passed is should_pass
    if expected_err:
        assert any(expected_err in f for f in verdict.failures)
    else:
        assert verdict.failures == []
