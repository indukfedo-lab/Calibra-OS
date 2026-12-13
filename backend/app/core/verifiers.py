from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from typing import Any, Dict, List


@dataclass
class VerificationVerdict:
    passed: bool
    checks_run: List[str]
    failures: List[str]


def verify_schema(payload: Dict[str, Any], required_fields: Dict[str, type]) -> List[str]:
    errors: List[str] = []
    for key, expected_type in required_fields.items():
        if key not in payload:
            errors.append(f"SCHEMA_MISSING_FIELD: '{key}'")
        elif not isinstance(payload[key], expected_type):
            errors.append(
                f"SCHEMA_TYPE_MISMATCH: '{key}' expected {expected_type.__name__}, "
                f"got {type(payload[key]).__name__}"
            )
    return errors


def verify_decimal_math(
    contract_amount: str, invoiced_amount: str, claimed_variance: str
) -> List[str]:
    """Exact Decimal accounting verification: LLM cannot hallucinate financial math."""
    try:
        c = Decimal(contract_amount)
        inv = Decimal(invoiced_amount)
        claimed = Decimal(claimed_variance)
    except InvalidOperation:
        return ["MATH_INVALID_DECIMAL_FORMAT"]

    expected = (c - inv).quantize(Decimal("0.01"))
    if claimed.quantize(Decimal("0.01")) != expected:
        return [
            f"MATH_VARIANCE_MISMATCH: claimed={claimed}, deterministic_expected={expected}"
        ]
    return []


def verify_verbatim_span(source_document: str, cited_quote: str) -> List[str]:
    """Exact substring span citation gate preventing fabricated contract/policy clauses."""
    norm_source = " ".join(source_document.split())
    norm_quote = " ".join(cited_quote.split())
    if not norm_quote or norm_quote not in norm_source:
        return ["CITATION_SPAN_NOT_FOUND_VERBATIM"]
    return []


def run_deterministic_gate(
    payload: Dict[str, Any],
    required_fields: Dict[str, type],
    source_document: str | None = None,
    cited_quote: str | None = None,
    math_triplet: tuple[str, str, str] | None = None,
) -> VerificationVerdict:
    checks: List[str] = ["schema_gate"]
    failures = verify_schema(payload, required_fields)

    if math_triplet is not None:
        checks.append("decimal_math_gate")
        failures.extend(verify_decimal_math(*math_triplet))

    if source_document is not None and cited_quote is not None:
        checks.append("verbatim_span_citation_gate")
        failures.extend(verify_verbatim_span(source_document, cited_quote))

    return VerificationVerdict(passed=len(failures) == 0, checks_run=checks, failures=failures)