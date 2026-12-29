import type { WorkloadKey } from "./types";

export interface WorkloadMeta {
  key: WorkloadKey;
  title: string;
  shortTitle: string;
  description: string;
}

export const WORKLOAD_OPTIONS: WorkloadMeta[] = [
  {
    key: "erp_reconciliation",
    title: "Contract & Invoice Reconciliation",
    shortTitle: "ERP Reconciliation",
    description:
      "4-way contract, CRM discount, usage, and invoice verification with exact decimal accounting.",
  },
  {
    key: "cyber_compliance",
    title: "Security & Compliance Audit",
    shortTitle: "Security Audit",
    description:
      "Alert triage, indirect prompt-injection quarantine, and policy compliance verification.",
  },
  {
    key: "swe_orchestration",
    title: "Engineering Change Verification",
    shortTitle: "Engineering Ops",
    description:
      "Migration analysis, patch synthesis, static checks, and sandboxed test execution.",
  },
];

export interface OptimizationStageMeta {
  epoch: number;
  label: string;
  technicalTag: string;
  description: string;
}

export const OPTIMIZATION_STAGES: OptimizationStageMeta[] = [
  {
    epoch: 0,
    label: "Baseline",
    technicalTag: "E0 PASC",
    description: "Risk-calibrated routing without learned policy memory.",
  },
  {
    epoch: 1,
    label: "Rule Memory",
    technicalTag: "E1 +ACE",
    description: "Adds fast execution loop rules learned from prior escalations.",
  },
  {
    epoch: 2,
    label: "Preference Tuned",
    technicalTag: "E2 +DPO",
    description: "Incorporates verified escalation preference pairs.",
  },
  {
    epoch: 3,
    label: "Distilled Model",
    technicalTag: "E3 +8B",
    description: "Routes routine steps to an owned 8B specialist model.",
  },
];

/**
 * Presentation-layer mapping from internal backend step identifiers
 * to clear, human-readable enterprise workflow labels.
 */
const STEP_LABEL_MAP: Record<string, string> = {
  // ERP Reconciliation
  parse_msa_clauses: "Parse Contract Clauses",
  extract_crm_discounts: "Extract Discount Terms",
  ingest_usage_telemetry: "Load Usage Telemetry",
  reconcile_cpi_escalator: "Reconcile CPI Escalator",
  verify_decimal_variance: "Verify Decimal Accuracy",
  check_deal_desk_exceptions: "Review Pricing Exceptions",
  validate_verbatim_citations: "Verify Source Citations",
  compute_ebitda_waterfall: "Calculate Financial Impact",
  assemble_dispute_packet: "Prepare Dispute Report",
  emit_hitl_journal_entry: "Draft Approval Entry",

  // Cyber Compliance
  ingest_siem_alerts: "Ingest Security Alerts",
  sanitize_ticket_payload: "Sanitize Incoming Payload",
  detect_indirect_injection: "Detect Prompt Injection",
  correlate_identity_graph: "Correlate Identity Signals",
  score_fraud_velocity: "Assess Anomaly Velocity",
  verify_tool_allowlist: "Check Tool Permissions",
  cross_check_eu_ai_act: "Verify Regulatory Controls",
  generate_opa_diff: "Draft Policy Update",
  sign_sha256_receipt: "Sign Audit Receipt",
  notify_ciso_queue: "Route to Security Review",

  // SWE Orchestration
  index_repo_ast: "Index Codebase Structure",
  localize_failing_spec: "Locate Failing Test",
  inspect_migration_diff: "Inspect Schema Migration",
  synthesize_patch_candidate: "Generate Patch Candidate",
  run_static_type_gate: "Run Type Verification",
  execute_sandbox_pytest: "Run Sandboxed Tests",
  audit_owasp_tool_calls: "Audit Tool Invocations",
  optimize_query_plan: "Optimize Query Plan",
  generate_pr_summary: "Summarize Pull Request",
  emit_otel_trace_bundle: "Export Telemetry Trace",
};

export function formatStepName(internalName: string): string {
  if (STEP_LABEL_MAP[internalName]) {
    return STEP_LABEL_MAP[internalName];
  }
  return internalName
    .split("_")
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ""))
    .join(" ");
}

const MODEL_TIER_LABEL_MAP: Record<string, string> = {
  "owned-8b-specialist": "Distilled Specialist",
  "claude-haiku-5-5": "Standard Worker",
  "claude-sonnet-5-5": "Mid-Tier Model",
  "claude-opus-5-5": "Flagship Escalation",
  "claude-fable-5-2": "Maximum Frontier",
  "gpt-5-6": "Long-Context Model",
};

export function formatModelTier(modelId: string, technicalMode: boolean): string {
  if (technicalMode) return modelId;
  return MODEL_TIER_LABEL_MAP[modelId] ?? modelId;
}

export interface LiveStageMeta {
  title: string;
  subtitle: string;
}

const LIVE_STAGE_MAP: Record<string, LiveStageMeta> = {
  owasp_guard: {
    title: "Security Inspection",
    subtitle: "Runtime prompt and tool-policy screening",
  },
  sql_tool: {
    title: "Data Retrieval",
    subtitle: "Loading contract and invoice records",
  },
  groq_worker: {
    title: "Primary Model Inference",
    subtitle: "Fast-tier structured extraction and confidence scoring",
  },
  deterministic_verifier: {
    title: "Deterministic Verification",
    subtitle: "Schema, exact decimal math, and verbatim quote checks",
  },
  groq_escalation: {
    title: "Escalation Review",
    subtitle: "Higher-capability model resolution and rule capture",
  },
  complete: {
    title: "Execution Complete",
    subtitle: "Verified output finalized and recorded to audit ledger",
  },
  error: {
    title: "Execution Blocked",
    subtitle: "Request stopped by runtime guardrails",
  },
};

export function formatLiveStage(stage: string): LiveStageMeta {
  return (
    LIVE_STAGE_MAP[stage] ?? {
      title: formatStepName(stage),
      subtitle: "Pipeline stage event",
    }
  );
}

const BENCHMARK_CHART_LABEL_MAP: Record<string, string> = {
  "Monolithic Fable 5.2": "Fable 5.2 (Monolithic)",
  "Monolithic Opus 5.5": "Opus 5.5 (Monolithic)",
  "Naive Static Router": "Static Router",
  "CALIBRA Epoch 0 (PASC)": "CALIBRA Baseline",
  "CALIBRA Epoch 1 (+ACE)": "CALIBRA Rule Memory",
  "CALIBRA Epoch 3 (+Owned 8B)": "CALIBRA Distilled",
};

export function formatBenchmarkName(
  rawName: string,
  technicalMode: boolean,
): string {
  if (technicalMode) return rawName;
  return BENCHMARK_CHART_LABEL_MAP[rawName] ?? rawName;
}

export function formatCheckName(checkId: string): string {
  const map: Record<string, string> = {
    schema_gate: "Schema Validation",
    decimal_math_gate: "Decimal Accounting",
    verbatim_span_citation_gate: "Verbatim Citation",
  };
  return map[checkId] ?? formatStepName(checkId);
}
