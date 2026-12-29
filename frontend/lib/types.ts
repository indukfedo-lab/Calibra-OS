export type WorkloadKey =
  | "erp_reconciliation"
  | "cyber_compliance"
  | "swe_orchestration";

export type WorkspaceTab = "benchmark" | "live";

export type BenchmarkSubTab = "trace" | "analytics" | "security";

export interface HealthStatus {
  status: string;
  engine?: string;
  db_backend?: string;
  groq_live_ready?: boolean;
  worker_model?: string;
  escalation_model?: string;
  ledger_entries?: number;
  ledger_integrity_valid?: boolean;
  persistent_ledger_entries?: number;
  persistent_ledger_valid?: boolean;
}

export interface StepTrace {
  step: number;
  name: string;
  input_tokens: number;
  effective_input_tokens: number;
  uncertainty: number;
  pasc_quantile: number;
  ucci_priority: number;
  calibrated_error_prob?: number;
  selected_model: string;
  escalated: boolean;
  cache_hit: boolean;
  shadow_prefill: boolean;
  saar_sticky: boolean;
  cliff_guard_triggered: boolean;
  cliff_message?: string;
  cost_usd: number;
  opus_baseline_usd: number;
  latency_ms: number;
  verifier_passed: boolean;
  verifier_checks?: string[];
  ace_rule_updated: string | null;
}

export interface RunResult {
  run_id: string;
  workload?: string;
  workload_label: string;
  epoch?: number;
  pasc: {
    alpha: number;
    num_steps_k?: number;
    n_calibration?: number;
    joint_max_quantile: number;
    naive_independent_coverage: number;
    pasc_guaranteed_coverage: number;
    bonferroni_alpha?: number;
    bonferroni_quantile?: number;
  };
  security: {
    safe_input: boolean;
    blocked_rules: string[];
    sanitized_preview: string;
  };
  summary: {
    calibra_cost_usd: number;
    opus_cost_usd: number;
    savings_vs_opus_pct: number;
    annual_ebit_delta_usd: number;
    total_latency_s: number;
    cache_hit_pct: number;
    escalations: number;
    cliff_events_prevented: number;
    accuracy_bootstrap_95ci: { mean: number; lo: number; hi: number };
    verifier_pass_pct?: number;
    owasp_blocked?: number;
  };
  steps: StepTrace[];
  opa_gitops_pr: {
    file_path: string;
    gitops_branch?: string;
    pr_title: string;
    policy_sha256: string;
    rego_content: string;
  };
  audit_receipt: {
    seq?: number;
    timestamp?: string;
    event_type?: string;
    prev_hash?: string;
    entry_hash: string;
  };
  ledger_integrity_valid?: boolean;
}

export interface EpochBenchmark {
  name: string;
  cost: number;
  latency_s: number;
  accuracy: number;
  sla: number;
  ebit_delta_1m: number;
}

export interface BenchmarksResponse {
  epochs: EpochBenchmark[];
}

export interface GateCandidateDecision {
  candidate_id: string;
  candidate_type?: string;
  train_task_accuracy_before?: number;
  train_task_accuracy_after?: number;
  held_out_accuracy_before?: number;
  held_out_accuracy_after?: number;
  cross_model_judge_score?: number;
  verdict_reason: string;
  promoted: boolean;
  gitops_pr_required?: boolean;
}

export interface GateDemoResponse {
  overfit_candidate: GateCandidateDecision;
  regularized_candidate: GateCandidateDecision;
  audit_hash: string;
}

export interface LiveEvent {
  stage: string;
  status?: string;
  detail?: string;
  execution_mode?: string;
  model?: string;
  final_model?: string;
  latency_ms?: number;
  tokens?: { in: number; out: number };
  uncertainty?: number;
  pasc_quantile?: number;
  raw_output?: Record<string, unknown>;
  final_output?: Record<string, unknown>;
  checks_run?: string[];
  failures?: string[];
  escalation_triggered?: boolean;
  escalated?: boolean;
  dpo_persisted?: boolean;
  blocked_rules?: string[];
  sanitized_text?: string;
  audit_hash?: string;
  run_id?: string;
  data?: Record<string, unknown>;
  audit_receipt?: {
    seq: number;
    timestamp: string;
    event_type: string;
    prev_hash: string;
    entry_hash: string;
  };
}

export interface ArtifactModalData {
  title: string;
  subtitle?: string;
  body: string;
}
