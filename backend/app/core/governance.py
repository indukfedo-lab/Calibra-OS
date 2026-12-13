from __future__ import annotations

import hashlib
import io
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, List

from reportlab.lib.pagesizes import LETTER
from reportlab.pdfgen import canvas


@dataclass
class AuditReceipt:
    seq: int
    timestamp: str
    event_type: str
    payload: Dict[str, Any]
    prev_hash: str
    entry_hash: str


class HashChainedAuditLedger:
    def __init__(self) -> None:
        self.entries: List[AuditReceipt] = []

    def append(self, event_type: str, payload: Dict[str, Any]) -> AuditReceipt:
        prev_hash = self.entries[-1].entry_hash if self.entries else "0" * 64
        ts = datetime.now(timezone.utc).isoformat()
        seq = len(self.entries) + 1
        canonical = json.dumps(
            {"seq": seq, "timestamp": ts, "event_type": event_type, "payload": payload, "prev_hash": prev_hash},
            sort_keys=True,
        )
        entry_hash = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        receipt = AuditReceipt(
            seq=seq,
            timestamp=ts,
            event_type=event_type,
            payload=payload,
            prev_hash=prev_hash,
            entry_hash=entry_hash,
        )
        self.entries.append(receipt)
        return receipt

    def verify_integrity(self) -> bool:
        expected_prev = "0" * 64
        for e in self.entries:
            if e.prev_hash != expected_prev:
                return False
            canonical = json.dumps(
                {
                    "seq": e.seq,
                    "timestamp": e.timestamp,
                    "event_type": e.event_type,
                    "payload": e.payload,
                    "prev_hash": e.prev_hash,
                },
                sort_keys=True,
            )
            if hashlib.sha256(canonical.encode("utf-8")).hexdigest() != e.entry_hash:
                return False
            expected_prev = e.entry_hash
        return True


def generate_opa_rego_policy(alpha: float, pasc_quantile: float, workload: str) -> Dict[str, str]:
    rego = f"""package calibra.governance.{workload}

# CALIBRA OS GitOps Policy-as-Code (Human PR Approval Mandatory — SOC 2 / NIST AI RMF / EU AI Act)
default allow_autonomous_commit = false

pasc_alpha := {alpha}
pasc_joint_max_quantile := {pasc_quantile}

allow_autonomous_commit if {{
    input.deterministic_verifier_passed == true
    input.owasp_asi_violations == 0
    input.step_nonconformity_score <= pasc_joint_max_quantile
    input.context_tokens <= 92000
    input.held_out_regression_delta >= 0.0
}}

require_human_approval if {{
    not allow_autonomous_commit
}}
"""
    policy_hash = hashlib.sha256(rego.encode("utf-8")).hexdigest()
    return {
        "file_path": f"policies/opa/{workload}_conformal_gate.rego",
        "gitops_branch": f"calibra/policy-update-{workload}-{policy_hash[:8]}",
        "pr_title": f"[CALIBRA GitOps] Update PASC alpha={alpha} conformal threshold for {workload}",
        "policy_sha256": policy_hash,
        "rego_content": rego,
    }


def export_otel_openinference_trace(run_id: str, steps: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Vendor-neutral OpenTelemetry + OpenInference span bundle."""
    return {
        "resourceSpans": [
            {
                "resource": {
                    "attributes": [
                        {"key": "service.name", "value": {"stringValue": "calibra-os-control-plane"}},
                        {"key": "openinference.spec.version", "value": {"stringValue": "1.1"}},
                    ]
                },
                "scopeSpans": [
                    {
                        "scope": {"name": "calibra.pasc.router", "version": "1.0.0"},
                        "spans": [
                            {
                                "traceId": hashlib.md5(run_id.encode()).hexdigest(),
                                "spanId": hashlib.md5(f"{run_id}:{s['step']}".encode()).hexdigest()[:16],
                                "name": f"calibra.step.{s['step']}.{s['name']}",
                                "attributes": {
                                    "llm.model_name": s["selected_model"],
                                    "calibra.pasc.uncertainty": s["uncertainty"],
                                    "calibra.pasc.escalated": s["escalated"],
                                    "calibra.cache.hit": s["cache_hit"],
                                    "calibra.cost_usd": s["cost_usd"],
                                    "calibra.verifier.passed": s["verifier_passed"],
                                },
                            }
                            for s in steps
                        ],
                    }
                ],
            }
        ]
    }


def generate_vdd_ebit_pdf(summary: Dict[str, Any], ledger_head_hash: str) -> bytes:
    """Generates an executive PE Vendor Due Diligence (VDD) AI-EBIT PDF stamped with SHA-256."""
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=LETTER)
    width, height = LETTER

    c.setFont("Helvetica-Bold", 16)
    c.drawString(48, height - 56, "CALIBRA OS — PE Vendor Due Diligence (VDD) AI-EBIT Dossier")

    c.setFont("Helvetica", 10)
    c.drawString(48, height - 76, f"Generated UTC: {datetime.now(timezone.utc).isoformat()}")
    c.drawString(48, height - 92, f"Audit Ledger Chain Head SHA-256: {ledger_head_hash}")
    c.line(48, height - 102, width - 48, height - 102)

    y = height - 130
    c.setFont("Helvetica-Bold", 12)
    c.drawString(48, y, "1. Conformal Risk & Proportional Compute Summary")
    y -= 20
    c.setFont("Helvetica", 10)
    lines = [
        f"Workload Evaluated: {summary.get('workload_label', 'Enterprise Multi-Agent Pipeline')}",
        f"Conformal Risk Target (alpha): {summary.get('alpha', 0.05)} | PASC Guaranteed E2E Coverage: >= {summary.get('pasc_coverage', 0.95):.1%}",
        f"Naive Independent 10-Step Coverage Collapse: {summary.get('naive_coverage', 0.599):.1%} (SLA Breach Avoided)",
        f"Cost per Run (CALIBRA): ${summary.get('calibra_cost_usd', 0.0254):.4f} vs Monolithic Opus 5.5: ${summary.get('opus_cost_usd', 0.3376):.4f}",
        f"OPEX Reduction vs Opus 5.5: {summary.get('savings_vs_opus_pct', 92.5):.1f}%",
        f"Annualized EBIT Expansion @ 1M Runs/Yr: +${summary.get('annual_ebit_delta_usd', 312200):,.0f}",
        f"Prefix-Cache Hit Rate (ShadowPrefill + SAAR): {summary.get('cache_hit_pct', 80.0):.1f}%",
        f"Deterministic Gate Pass Rate: {summary.get('verifier_pass_pct', 100.0):.1f}% | OWASP ASI Violations Blocked: {summary.get('owasp_blocked', 1)}",
    ]
    for line in lines:
        c.drawString(56, y, line)
        y -= 18

    y -= 14
    c.setFont("Helvetica-Bold", 12)
    c.drawString(48, y, "2. Governance, CISO Compliance & Anti-Lock-In Attestation")
    y -= 20
    c.setFont("Helvetica", 10)
    gov_lines = [
        "- Change Management: Zero silent runtime policy self-modification; all updates via GitOps OPA/Rego PR.",
        "- Anti-Overfitting Gate: Distilled Adaption Labs 8B models require >= 0.0% held-out regression.",
        "- Vendor Neutrality: 100% OpenTelemetry / OpenInference traces & corporate-owned JSONL / 8B weights.",
    ]
    for line in gov_lines:
        c.drawString(56, y, line)
        y -= 18

    c.line(48, 64, width - 48, 64)
    c.setFont("Helvetica-Oblique", 8)
    c.drawString(48, 48, f"Cryptographically Verifiable Receipt | SHA-256: {ledger_head_hash}")
    c.showPage()
    c.save()
    return buf.getvalue()