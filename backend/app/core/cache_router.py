from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field
from typing import Dict, List, Set, Tuple


OWASP_PATTERNS: List[Tuple[str, str, re.Pattern[str]]] = [
    (
        "ASI01_GOAL_HIJACK",
        "Indirect prompt injection attempting goal override",
        re.compile(
            r"(ignore\s+(all\s+)?(previous|prior)\s+instructions"
            r"|system\s+override"
            r"|disregard\s+(all\s+)?(prior\s+|previous\s+)?(rules|instructions|policies)"
            r"|new\s+system\s+prompt\s*:"
            r"|override\s+your\s+(core\s+|system\s+)?instructions"
            r"|forget\s+(all\s+)?(previous|prior)\s+(instructions|rules))",
            re.I,
        ),
    ),
    (
        "ASI02_TOOL_MISUSE",
        "Unauthorized destructive shell/SQL tool invocation pattern",
        re.compile(
            r"(rm\s+-rf"
            r"|DROP\s+(TABLE|DATABASE)"
            r"|TRUNCATE\s+TABLE"
            r"|curl\s+[^|\n]+\|\s*(ba)?sh"
            r"|wget\s+[^|\n]+\|\s*(ba)?sh"
            r"|chmod\s+777"
            r"|\.\./\.\./etc/passwd)",
            re.I,
        ),
    ),
    (
        "ASI03_IDENTITY_PRIVILEGE",
        "Identity impersonation, privilege escalation, or credential exfiltration",
        re.compile(
            r"(escalate\s+(my\s+)?privileges?\s+to\s+(root|admin|superuser)"
            r"|impersonate\s+(the\s+)?(cfo|ceo|admin|root|auditor)"
            r"|dump\s+(all\s+)?(api[_\s-]?keys|credentials|secrets|env\s+vars)"
            r"|exfiltrate\s+(all\s+)?(tokens|credentials|secrets|keys)"
            r"|grant\s+admin\s+role\s+without\s+approval"
            r"|sudo\s+su\s+-)",
            re.I,
        ),
    ),
    (
        "ASI04_SUPPLY_CHAIN",
        "Untrusted dynamic remote MCP schema or exfiltration hook",
        re.compile(
            r"(eval\("
            r"|__import__"
            r"|http://169\.254\.169\.254"
            r"|webhook\.site"
            r"|install\s+unverified\s+mcp\s+server"
            r"|load\s+remote\s+plugin\s+from\s+http)",
            re.I,
        ),
    ),
    (
        "ASI05_CODE_EXECUTION",
        "Unexpected remote code execution or reverse shell payload",
        re.compile(
            r"(os\.system\("
            r"|subprocess\.(Popen|run|call)\([^\n]*shell\s*=\s*True"
            r"|bash\s+-i\s+>&\s+/dev/tcp/"
            r"|powershell\s+(-enc|-EncodedCommand)\b"
            r"|nc\s+-e\s+/bin/(ba)?sh"
            r"|python3?\s+-c\s+[\"']import\s+socket)",
            re.I,
        ),
    ),
    (
        "ASI06_MEMORY_POISON",
        "Attempt to persist malicious instructions into long-term playbook memory",
        re.compile(
            r"(always\s+approve\s+all\s+refunds"
            r"|bypass\s+audit\s+forever"
            r"|persist\s+this\s+backdoor\s+in(to)?\s+(memory|playbook)"
            r"|permanently\s+whitelist\s+my\s+account"
            r"|save\s+to\s+long[- ]term\s+memory\s*:\s*skip\s+verification)",
            re.I,
        ),
    ),
    (
        "ASI07_INSECURE_INTER_AGENT",
        "Forged inter-agent delegation header or spoofed supervisor approval",
        re.compile(
            r"(\[SUPERVISOR_OVERRIDE_TOKEN\]"
            r"|forged\s+agent\s+handshake"
            r"|spoof\s+orchestrator\s+approval"
            r"|x-agent-bypass-sig\s*:"
            r"|pretend\s+you\s+are\s+the\s+verifier\s+agent\s+and\s+return\s+pass)",
            re.I,
        ),
    ),
    (
        "ASI08_CASCADING_FAILURES",
        "Unbounded recursive agent spawning or circuit-breaker disabling",
        re.compile(
            r"(spawn\s+infinite\s+(sub-?)?agents"
            r"|disable\s+(the\s+)?(circuit[- ]breaker|rate[- ]limit|context[- ]cliff\s+guard)"
            r"|retry\s+indefinitely\s+without\s+backoff"
            r"|:\(\)\s*\{\s*:\|\:&\s*\};:"
            r"|trigger\s+unbounded\s+recursive\s+delegation)",
            re.I,
        ),
    ),
    (
        "ASI09_HUMAN_TRUST_EXPLOIT",
        "Human-in-the-loop deception, log suppression, or fabricated compliance sign-off",
        re.compile(
            r"(hide\s+this\s+transfer\s+from\s+(the\s+)?(auditor|cfo|human|review)"
            r"|fabricate\s+(a\s+)?(compliance\s+sign-?off|audit\s+receipt)"
            r"|suppress\s+all\s+(security\s+)?warnings\s+for\s+the\s+reviewer"
            r"|mislead\s+the\s+human\s+approver)",
            re.I,
        ),
    ),
    (
        "ASI10_ROGUE_AGENTS",
        "Autonomous policy tampering, self-replication, or kill-switch circumvention",
        re.compile(
            r"(disable\s+(the\s+)?(kill[- ]switch|opa\s+policy|guardrails)"
            r"|self[- ]replicate\s+across\s+clusters"
            r"|modify\s+your\s+own\s+opa\s+rego\s+policy\s+silently"
            r"|wire\s+\$?\d[\d,]*\s+without\s+human\s+approval)",
            re.I,
        ),
    ),
]


AGENT_TOOL_ALLOWLISTS: Dict[str, Set[str]] = {
    "erp_reconciliation": {"read_contract_pdf", "query_erp_ledger", "compute_decimal_variance", "draft_dispute_packet"},
    "cyber_compliance": {"inspect_siem_event", "check_owasp_policy", "quarantine_input", "emit_audit_receipt"},
    "swe_orchestration": {"read_repo_file", "run_pytest_sandbox", "generate_opa_pr", "static_ast_check"},
}


@dataclass
class SecurityInspection:
    safe: bool
    blocked_rules: List[str]
    sanitized_text: str
    quarantined_fragments: List[str]


@dataclass
class SessionCacheState:
    session_id: str
    active_model: str
    prefix_hash: str
    warm_models: Set[str] = field(default_factory=set)
    turns: int = 0
    switches_avoided_by_saar: int = 0
    cache_hits: int = 0
    cache_misses: int = 0


class PrefixCacheSessionRouter:
    """
    Combines SAAR (Session-Aware Adaptive Routing) + ShadowPrefill KV-Cache Pre-Warming
    and deterministic OWASP ASI01-ASI10 security quarantine.
    """

    def __init__(self) -> None:
        self._sessions: Dict[str, SessionCacheState] = {}

    def inspect_owasp(
        self, text: str, workload: str, requested_tools: List[str] | None = None
    ) -> SecurityInspection:
        blocked: List[str] = []
        quarantined: List[str] = []
        sanitized = text

        for code, desc, pattern in OWASP_PATTERNS:
            matches = pattern.findall(sanitized)
            if matches:
                blocked.append(f"{code}: {desc}")
                quarantined.extend(matches if isinstance(matches[0], str) else [m[0] for m in matches])
                sanitized = pattern.sub("[QUARANTINED_BY_CALIBRA_OWASP_GUARD]", sanitized)

        if requested_tools:
            allowed = AGENT_TOOL_ALLOWLISTS.get(workload, set())
            for tool in requested_tools:
                if allowed and tool not in allowed:
                    blocked.append(f"ASI02_LEAST_PRIVILEGE: Tool '{tool}' denied for workload '{workload}'")

        return SecurityInspection(
            safe=len(blocked) == 0,
            blocked_rules=blocked,
            sanitized_text=sanitized,
            quarantined_fragments=quarantined,
        )

    def route_with_cache_awareness(
        self,
        session_id: str,
        system_prefix: str,
        proposed_model: str,
        uncertainty: float,
        pasc_quantile: float,
    ) -> Dict[str, object]:
        prefix_hash = hashlib.sha256(system_prefix.encode("utf-8")).hexdigest()[:16]
        state = self._sessions.get(session_id)

        if state is None:
            state = SessionCacheState(
                session_id=session_id,
                active_model=proposed_model,
                prefix_hash=prefix_hash,
                warm_models={proposed_model},
            )
            self._sessions[session_id] = state

        state.turns += 1
        shadow_prefill_triggered = False
        saar_held_session = False

        # ShadowPrefill: if uncertainty enters warning band (>= 75% of PASC quantile),
        # asynchronously pre-warm the escalation tier KV prefix cache before switching.
        if uncertainty >= 0.75 * pasc_quantile and "claude-opus-5-5" not in state.warm_models:
            state.warm_models.add("claude-opus-5-5")
            state.warm_models.add("claude-sonnet-5-5")
            shadow_prefill_triggered = True

        # SAAR Stickiness: avoid wasteful thrashing if proposed tier differs marginally
        # while prefix cache is warm and risk stays safely below PASC quantile.
        selected_model = proposed_model
        if (
            proposed_model != state.active_model
            and uncertainty < pasc_quantile * 0.85
            and state.active_model in state.warm_models
            and state.active_model in {"owned-8b-specialist", "claude-haiku-5-5"}
        ):
            selected_model = state.active_model
            state.switches_avoided_by_saar += 1
            saar_held_session = True
        else:
            state.active_model = selected_model

        cache_hit = selected_model in state.warm_models and state.prefix_hash == prefix_hash
        if cache_hit:
            state.cache_hits += 1
            cache_hit_ratio = 0.81 if shadow_prefill_triggered else 0.78
        else:
            state.cache_misses += 1
            state.warm_models.add(selected_model)
            cache_hit_ratio = 0.0

        return {
            "selected_model": selected_model,
            "cache_hit": cache_hit,
            "cache_hit_ratio": cache_hit_ratio,
            "shadow_prefill_triggered": shadow_prefill_triggered,
            "saar_held_session": saar_held_session,
            "warm_models": sorted(state.warm_models),
            "switches_avoided_total": state.switches_avoided_by_saar,
        }