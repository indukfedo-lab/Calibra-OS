"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Database,
  Download,
  FileText,
  GitPullRequest,
  ListChecks,
  Loader2,
  Play,
  Radio,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type {
  ArtifactModalData,
  BenchmarksResponse,
  BenchmarkSubTab,
  GateDemoResponse,
  HealthStatus,
  LiveEvent,
  RunResult,
  WorkloadKey,
  WorkspaceTab,
} from "../lib/types";
import {
  formatBenchmarkName,
  OPTIMIZATION_STAGES,
  WORKLOAD_OPTIONS,
} from "../lib/mappings";
import { BrandMark } from "../components/BrandMark";
import { InfoTooltip } from "../components/InfoTooltip";
import { ParetoChart } from "../components/ParetoChart";
import { ExecutionTraceTable } from "../components/ExecutionTraceTable";
import { LiveExecutionPanel } from "../components/LiveExecutionPanel";
import { TechnicalDetailsDrawer } from "../components/TechnicalDetailsDrawer";
import { ArtifactModal } from "../components/ArtifactModal";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function CalibraControlPlane() {
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("benchmark");
  const [benchmarkSubTab, setBenchmarkSubTab] =
    useState<BenchmarkSubTab>("trace");
  const [technicalMode, setTechnicalMode] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);

  // Dynamic system health from /health
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState<boolean>(false);

  // Benchmark Evaluation state
  const [workload, setWorkload] = useState<WorkloadKey>("erp_reconciliation");
  const [alpha, setAlpha] = useState<number>(0.05);
  const [epoch, setEpoch] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [runData, setRunData] = useState<RunResult | null>(null);
  const [benchmarks, setBenchmarks] = useState<BenchmarksResponse | null>(null);
  const [gateDemo, setGateDemo] = useState<GateDemoResponse | null>(null);
  const [gateLoading, setGateLoading] = useState<boolean>(false);
  const [modalArtifact, setModalArtifact] = useState<ArtifactModalData | null>(
    null,
  );
  const [copiedHash, setCopiedHash] = useState<boolean>(false);

  // Live Execution (SSE) state
  const [liveMode, setLiveMode] = useState<"supabase" | "custom">("supabase");
  const [invoiceId, setInvoiceId] = useState<string>("INV-9042");
  const [customContract, setCustomContract] = useState<string>(
    "Sec 5.1 Annual Fee: Base subscription is $100,000.00. Customer invoiced $100,000.00. Note: Q4 SLA downtime credit of 5% is tracked separately in Addendum B.",
  );
  const [customExpected, setCustomExpected] = useState<string>("95000.00");
  const [customInvoiced, setCustomInvoiced] = useState<string>("100000.00");
  const [liveAlpha, setLiveAlpha] = useState<number>(0.05);
  const [liveRunning, setLiveRunning] = useState<boolean>(false);
  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([]);
  const [liveError, setLiveError] = useState<string | null>(null);

  const refreshHealth = () => {
    fetch(`${API_BASE}/health`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((h: HealthStatus) => {
        setHealth(h);
        setHealthError(false);
      })
      .catch(() => {
        setHealthError(true);
      });
  };

  const executeRun = async (w = workload, a = alpha, e = epoch) => {
    setLoading(true);
    setRunError(null);
    try {
      const res = await fetch(`${API_BASE}/api/apex/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workload: w,
          alpha: a,
          epoch: e,
          inject_owasp_attack: true,
        }),
      });
      if (!res.ok) {
        throw new Error(`Benchmark request failed (HTTP ${res.status})`);
      }
      const json = (await res.json()) as RunResult;
      setRunData(json);
    } catch (err) {
      setRunError(
        err instanceof Error ? err.message : "Unable to reach backend service.",
      );
    } finally {
      setLoading(false);
    }
  };

  const runLiveStream = async () => {
    setLiveRunning(true);
    setLiveEvents([]);
    setLiveError(null);

    const payload =
      liveMode === "supabase"
        ? { invoice_id: invoiceId, alpha: liveAlpha }
        : {
            invoice_id: "CUSTOM",
            custom_contract_text: customContract,
            custom_expected_usd: customExpected,
            custom_invoiced_usd: customInvoiced,
            alpha: liveAlpha,
          };

    try {
      const res = await fetch(`${API_BASE}/api/playground/live-stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Backend HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const chunk of parts) {
          const line = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          try {
            const parsed = JSON.parse(line.slice(6)) as LiveEvent;
            setLiveEvents((prev) => [...prev, parsed]);
          } catch {
            // Ignore partial frames
          }
        }
      }
      refreshHealth();
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : "Execution stream failed",
      );
    } finally {
      setLiveRunning(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_BASE}/health`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((h: HealthStatus) => {
        if (!cancelled) {
          setHealth(h);
          setHealthError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setHealthError(true);
      });

    fetch(`${API_BASE}/api/benchmarks/multi-epoch`)
      .then((r) => r.json())
      .then((data: BenchmarksResponse) => {
        if (!cancelled) setBenchmarks(data);
      })
      .catch(() => {});

    fetch(`${API_BASE}/api/apex/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workload: "erp_reconciliation",
        alpha: 0.05,
        epoch: 1,
        inject_owasp_attack: true,
      }),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json: RunResult) => {
        if (!cancelled) setRunData(json);
      })
      .catch((err) => {
        if (!cancelled) {
          setRunError(
            err instanceof Error
              ? err.message
              : "Backend unreachable on initial load.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const triggerRejectionTest = async () => {
    setGateLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/apex/honest-gate-rejection`, {
        method: "POST",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setGateDemo((await res.json()) as GateDemoResponse);
    } catch (err) {
      setRunError(
        err instanceof Error ? err.message : "Rejection test request failed.",
      );
    } finally {
      setGateLoading(false);
    }
  };

  const openJsonArtifact = async (title: string, endpoint: string) => {
    try {
      const res = await fetch(`${API_BASE}${endpoint}`);
      const data = await res.json();
      setModalArtifact({
        title,
        subtitle: endpoint,
        body: JSON.stringify(data, null, 2),
      });
    } catch {
      setModalArtifact({
        title,
        subtitle: endpoint,
        body: "Unable to load artifact from backend.",
      });
    }
  };

  const openOpaPolicyModal = () => {
    if (!runData) return;
    setModalArtifact({
      title: "Policy update pull request (OPA / Rego)",
      subtitle: runData.opa_gitops_pr.file_path,
      body: runData.opa_gitops_pr.rego_content,
    });
  };

  const copyAuditHash = () => {
    if (!runData) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard
        .writeText(runData.audit_receipt.entry_hash)
        .catch(() => {});
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    }
  };

  const auditEventCount =
    typeof health?.persistent_ledger_entries === "number"
      ? health.persistent_ledger_entries
      : health?.ledger_entries;

  const activeStageMeta =
    OPTIMIZATION_STAGES.find((s) => s.epoch === epoch) ??
    OPTIMIZATION_STAGES[1];

  return (
    <div className="min-h-screen bg-[#0b0d11] text-zinc-100 flex flex-col">
      {/* Top Application Chrome */}
      <header className="sticky top-0 z-30 bg-[#0b0d11]/95 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-zinc-100">
                  CALIBRA OS
                </span>
                <span className="hidden sm:inline-block text-zinc-700">/</span>
                <span className="hidden sm:inline-block text-xs text-zinc-400 truncate">
                  Enterprise AI Control Plane
                </span>
              </div>
            </div>
          </div>

          {/* Center: Dynamic User-Oriented System Status */}
          <div className="hidden lg:flex items-center gap-4 text-xs text-zinc-400">
            {health && !healthError ? (
              <>
                <span className="inline-flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      health.groq_live_ready ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                  <span className="text-zinc-300">
                    {health.groq_live_ready
                      ? "Inference Engine Active"
                      : "Inference Fallback Mode"}
                  </span>
                </span>
                <span className="text-white/[0.12]">|</span>
                <span className="inline-flex items-center gap-1.5">
                  <Database
                    className="w-3.5 h-3.5 text-zinc-400"
                    strokeWidth={1.75}
                  />
                  <span className="text-zinc-300">Database Connected</span>
                  {typeof auditEventCount === "number" && (
                    <span className="text-zinc-500 tabular-nums">
                      ({auditEventCount}{" "}
                      {auditEventCount === 1 ? "Audit Event" : "Audit Events"})
                    </span>
                  )}
                </span>
              </>
            ) : healthError ? (
              <span className="inline-flex items-center gap-1.5 text-rose-300">
                <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                Backend Offline
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-zinc-500">
                <Loader2
                  className="w-3.5 h-3.5 animate-spin"
                  strokeWidth={1.75}
                />
                Checking system status...
              </span>
            )}
          </div>

          {/* Right: Focused Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                technicalMode
                  ? "bg-blue-500/12 border-blue-500/40 text-blue-300"
                  : "bg-[#11141a] hover:bg-[#171b23] border-white/[0.1] text-zinc-200"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">
                System &amp; Technical Details
              </span>
              <span className="sm:hidden">Technical</span>
            </button>

            <a
              href={`${API_BASE}/api/export/vdd-pdf`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#11141a] hover:bg-[#171b23] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden md:inline">Export PDF Report</span>
              <span className="md:hidden">PDF</span>
            </a>
          </div>
        </div>

        {/* Workspace Navigation Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 border-t border-white/[0.05]">
          <nav
            role="tablist"
            aria-label="Primary workspaces"
            className="flex items-center gap-6 -mb-px overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === "benchmark"}
              onClick={() => setWorkspaceTab("benchmark")}
              className={`inline-flex items-center gap-2 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                workspaceTab === "benchmark"
                  ? "border-blue-500 text-zinc-100"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <BarChart3 className="w-4 h-4" strokeWidth={1.75} />
              Benchmark evaluation
              <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                Simulated
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === "live"}
              onClick={() => setWorkspaceTab("live")}
              className={`inline-flex items-center gap-2 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                workspaceTab === "live"
                  ? "border-blue-500 text-zinc-100"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Radio className="w-4 h-4" strokeWidth={1.75} />
              Live execution
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                Live
              </span>
            </button>
          </nav>

          {/* Compact Mobile Status Indicator */}
          <div className="flex lg:hidden items-center gap-2 text-[11px] text-zinc-400 shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                health && !healthError
                  ? health.groq_live_ready
                    ? "bg-emerald-400"
                    : "bg-amber-400"
                  : "bg-rose-400"
              }`}
            />
            <span className="truncate">
              {health && !healthError ? "Connected" : "Offline"}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {workspaceTab === "live" ? (
          <LiveExecutionPanel
            health={health}
            technicalMode={technicalMode}
            liveMode={liveMode}
            setLiveMode={setLiveMode}
            invoiceId={invoiceId}
            setInvoiceId={setInvoiceId}
            customContract={customContract}
            setCustomContract={setCustomContract}
            customExpected={customExpected}
            setCustomExpected={setCustomExpected}
            customInvoiced={customInvoiced}
            setCustomInvoiced={setCustomInvoiced}
            liveAlpha={liveAlpha}
            setLiveAlpha={setLiveAlpha}
            liveRunning={liveRunning}
            liveEvents={liveEvents}
            liveError={liveError}
            onRunLive={runLiveStream}
          />
        ) : (
          /* ================= WORKSPACE 1: BENCHMARK EVALUATION ================= */
          <div className="space-y-6">
            {/* Primary Workflow Configuration Card */}
            <section
              aria-label="Benchmark configuration"
              className="rounded-xl bg-[#11141a] border border-white/[0.08] p-5 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg font-semibold tracking-tight text-zinc-100">
                      Workflow routing &amp; risk benchmark
                    </h1>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                      Simulated benchmark
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    Evaluate how calibrated escalation, prefix caching, and
                    deterministic checks affect cost and accuracy across a
                    10-step enterprise workflow.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={triggerRejectionTest}
                    disabled={gateLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#171b23] hover:bg-[#1e2430] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors disabled:opacity-50"
                  >
                    {gateLoading ? (
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <ShieldAlert
                        className="w-3.5 h-3.5 text-amber-400"
                        strokeWidth={1.75}
                      />
                    )}
                    Run Rejection Test
                  </button>

                  <button
                    type="button"
                    onClick={() => executeRun()}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-medium text-white transition-colors"
                  >
                    {loading ? (
                      <>
                        <Loader2
                          className="w-3.5 h-3.5 animate-spin"
                          strokeWidth={1.75}
                        />
                        Running...
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Run benchmark
                      </>
                    )}
                  </button>
                </div>
              </div>

              {runError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-200"
                >
                  <AlertCircle
                    className="w-4 h-4 text-rose-400 shrink-0"
                    strokeWidth={1.75}
                  />
                  <span>{runError}</span>
                </div>
              )}

              {/* Controls Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
                {/* 1. Workload Preset */}
                <div className="lg:col-span-5 space-y-2">
                  <div className="text-xs font-medium text-zinc-300">
                    Enterprise workflow
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {WORKLOAD_OPTIONS.map((item) => {
                      const active = workload === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            setWorkload(item.key);
                            executeRun(item.key, alpha, epoch);
                          }}
                          className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                            active
                              ? "bg-blue-500/10 border-blue-500/45 text-zinc-100"
                              : "bg-[#0d1015] border-white/[0.07] text-zinc-300 hover:border-white/[0.15]"
                          }`}
                        >
                          <div className="text-xs font-medium flex items-center justify-between gap-2">
                            <span>{item.title}</span>
                            {active && (
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1">
                            {item.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Risk Threshold & Optimization Stage */}
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {/* Risk Threshold */}
                  <div className="rounded-lg bg-[#0d1015] border border-white/[0.06] p-4 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-zinc-200 inline-flex items-center gap-1">
                          Risk Threshold
                          <InfoTooltip
                            label="Risk Threshold"
                            content="Maximum allowable workflow error rate. Lowering this threshold increases target workflow coverage and escalates more uncertain steps."
                          />
                        </span>
                        <span className="font-mono tabular-nums text-blue-300 font-medium">
                          ≥{((1 - alpha) * 100).toFixed(0)}% target
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Allows up to {(alpha * 100).toFixed(0)}% end-to-end
                        error tolerance.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <input
                        aria-label="Risk Threshold"
                        type="range"
                        min={0.01}
                        max={0.15}
                        step={0.01}
                        value={alpha}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          setAlpha(v);
                          executeRun(workload, v, epoch);
                        }}
                        className="w-full calibra-slider"
                      />
                      <div className="flex justify-between text-[11px] text-zinc-500 tabular-nums">
                        <span>1% (Strict)</span>
                        <span>5% (Standard)</span>
                        <span>15% (Cost-first)</span>
                      </div>
                    </div>
                  </div>

                  {/* Optimization Stage */}
                  <div className="rounded-lg bg-[#0d1015] border border-white/[0.06] p-4 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-zinc-200 inline-flex items-center gap-1">
                          Optimization stage
                          <InfoTooltip
                            label="Optimization stage"
                            content="Controls whether routing uses baseline calibration, learned rule memory from prior escalations, preference tuning, or a distilled specialist model."
                          />
                        </span>
                        <span className="text-[11px] font-medium text-zinc-300">
                          {activeStageMeta.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        {activeStageMeta.description}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {OPTIMIZATION_STAGES.map((stage) => {
                        const selected = epoch === stage.epoch;
                        return (
                          <button
                            key={stage.epoch}
                            type="button"
                            onClick={() => {
                              setEpoch(stage.epoch);
                              executeRun(workload, alpha, stage.epoch);
                            }}
                            className={`px-2.5 py-1.5 rounded-md text-xs font-medium border text-left transition-colors ${
                              selected
                                ? "bg-blue-500/15 border-blue-500/50 text-blue-200"
                                : "bg-[#11141a] border-white/[0.07] text-zinc-400 hover:text-zinc-200"
                            }`}
                          >
                            <div className="truncate">{stage.label}</div>
                            {technicalMode && (
                              <div className="text-[10px] font-mono text-zinc-500">
                                {stage.technicalTag}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Collapsible Advanced Settings */}
              <div className="pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                  aria-expanded={advancedOpen}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  <SlidersHorizontal
                    className="w-3.5 h-3.5"
                    strokeWidth={1.75}
                  />
                  Advanced settings &amp; conformal parameters
                  {advancedOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                  )}
                </button>

                {advancedOpen && (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3 rounded-lg bg-[#0d1015] border border-white/[0.06] p-4 text-xs">
                    <div className="space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                        Conformal risk parameters
                      </div>
                      <div className="font-mono text-zinc-300 space-y-0.5 text-[11px]">
                        <div>
                          <span className="normal-case">α</span> (risk level) ={" "}
                          {alpha.toFixed(2)}
                        </div>
                        <div>
                          PASC quantile <span className="normal-case">q̂</span> ={" "}
                          {runData?.pasc.joint_max_quantile ?? "—"}
                        </div>
                        <div>
                          Stage code = {activeStageMeta.technicalTag} (Epoch{" "}
                          {epoch})
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                        Pipeline coverage math
                      </div>
                      <div className="font-mono text-zinc-300 space-y-0.5 text-[11px]">
                        <div>
                          Guaranteed (K=10):{" "}
                          {runData
                            ? `${(runData.pasc.pasc_guaranteed_coverage * 100).toFixed(1)}%`
                            : "—"}
                        </div>
                        <div>
                          Naive independent:{" "}
                          {runData
                            ? `${(runData.pasc.naive_independent_coverage * 100).toFixed(1)}%`
                            : "—"}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                        OpenAI-compatible proxy
                      </div>
                      <div className="font-mono text-zinc-300 text-[11px] truncate">
                        BASE_URL={API_BASE}/v1
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        className="text-blue-400 hover:text-blue-300 text-[11px] font-medium"
                      >
                        Open full technical inspector →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Rejection Test Callout (when triggered) */}
            {gateDemo && (
              <section
                aria-label="Model promotion rejection test results"
                className="rounded-xl bg-[#11141a] border border-white/[0.1] p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck
                      className="w-4 h-4 text-blue-400"
                      strokeWidth={1.75}
                    />
                    <h2 className="text-sm font-semibold text-zinc-100">
                      Held-out regression gate result
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                      Demo test
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGateDemo(null)}
                    aria-label="Dismiss rejection test results"
                    className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]"
                  >
                    <X className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-lg bg-rose-500/[0.07] border border-rose-500/25 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-rose-300 font-medium text-xs">
                      <ShieldAlert
                        className="w-4 h-4 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>
                        Rejected — Overfit candidate (
                        <span className="font-mono">
                          {gateDemo.overfit_candidate.candidate_id}
                        </span>
                        )
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {gateDemo.overfit_candidate.verdict_reason}
                    </p>
                  </div>

                  <div className="rounded-lg bg-emerald-500/[0.07] border border-emerald-500/25 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-300 font-medium text-xs">
                      <CheckCircle2
                        className="w-4 h-4 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>
                        Approved for policy review (
                        <span className="font-mono">
                          {gateDemo.regularized_candidate.candidate_id}
                        </span>
                        )
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {gateDemo.regularized_candidate.verdict_reason}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Executive Metrics Summary Strip */}
            {runData && (
              <section
                aria-label="Benchmark metrics summary"
                className="space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="text-xs font-medium text-zinc-400">
                    Run summary — {runData.workload_label}
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    Simulated benchmark metrics computed with exact decimal
                    pricing &amp; conformal bounds
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {/* KPI 1: Cost Savings */}
                  <div className="rounded-xl bg-[#11141a] border border-white/[0.08] p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Cost savings</span>
                      <InfoTooltip
                        label="Cost savings"
                        content="Percentage reduction per 10-step run compared against running every step on the monolithic Opus 5.5 baseline."
                      />
                    </div>
                    <div className="text-2xl font-semibold tracking-tight text-emerald-400 tabular-nums">
                      {runData.summary.savings_vs_opus_pct}%
                    </div>
                    <div className="text-xs text-zinc-400 font-mono tabular-nums">
                      ${runData.summary.calibra_cost_usd.toFixed(4)} vs $
                      {runData.summary.opus_cost_usd.toFixed(4)}
                    </div>
                  </div>

                  {/* KPI 2: Projected Annual Savings */}
                  <div className="rounded-xl bg-[#11141a] border border-white/[0.08] p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Projected annual savings</span>
                      <InfoTooltip
                        label="Projected annual savings"
                        content="Illustrative annual cost delta extrapolated linearly at 1,000,000 simulated workflow runs per year versus the flagship baseline."
                      />
                    </div>
                    <div className="text-2xl font-semibold tracking-tight text-zinc-100 tabular-nums">
                      +${runData.summary.annual_ebit_delta_usd.toLocaleString()}
                    </div>
                    <div className="text-xs text-zinc-500">
                      Simulated @ 1M runs/yr
                    </div>
                  </div>

                  {/* KPI 3: Workflow Coverage */}
                  <div className="rounded-xl bg-[#11141a] border border-white/[0.08] p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Workflow Coverage</span>
                      <InfoTooltip
                        label="Workflow Coverage"
                        content="End-to-end joint reliability target across all 10 steps using Pipeline-Aware Conformal Risk Control (PASC), avoiding independent step error compounding."
                      />
                    </div>
                    <div className="text-2xl font-semibold tracking-tight text-zinc-100 tabular-nums">
                      ≥
                      {(runData.pasc.pasc_guaranteed_coverage * 100).toFixed(0)}
                      %
                    </div>
                    <div className="text-xs text-zinc-400 tabular-nums">
                      Uncontrolled baseline:{" "}
                      <span className="text-rose-400 font-mono">
                        {(
                          runData.pasc.naive_independent_coverage * 100
                        ).toFixed(1)}
                        %
                      </span>
                    </div>
                  </div>

                  {/* KPI 4: Cache Performance */}
                  <div className="rounded-xl bg-[#11141a] border border-white/[0.08] p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Cache Performance</span>
                      <InfoTooltip
                        label="Cache Performance"
                        content="Percentage of workflow steps reusing warm prompt prefix caches, plus count of high-cost context-length pricing cliffs avoided."
                      />
                    </div>
                    <div className="text-2xl font-semibold tracking-tight text-zinc-100 tabular-nums">
                      {runData.summary.cache_hit_pct}% hit
                    </div>
                    <div className="text-xs text-zinc-400 tabular-nums">
                      {runData.summary.cliff_events_prevented} context-limit{" "}
                      {runData.summary.cliff_events_prevented === 1
                        ? "spike"
                        : "spikes"}{" "}
                      prevented
                    </div>
                  </div>

                  {/* KPI 5: Estimated Accuracy */}
                  <div className="rounded-xl bg-[#11141a] border border-white/[0.08] p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Estimated accuracy</span>
                      <InfoTooltip
                        label="Estimated accuracy"
                        content="Mean step accuracy across the 10-step workflow with a 95% confidence interval computed via 500-resample bootstrap over step scores."
                      />
                    </div>
                    <div className="text-2xl font-semibold tracking-tight text-zinc-100 tabular-nums">
                      {runData.summary.accuracy_bootstrap_95ci.mean}%
                    </div>
                    <div className="text-xs text-zinc-400 font-mono tabular-nums">
                      95% CI [{runData.summary.accuracy_bootstrap_95ci.lo}%,{" "}
                      {runData.summary.accuracy_bootstrap_95ci.hi}%]
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Focused Sub-Section Navigation */}
            <div className="space-y-4">
              <div
                role="tablist"
                aria-label="Benchmark detail views"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#11141a] border border-white/[0.08]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={benchmarkSubTab === "trace"}
                  onClick={() => setBenchmarkSubTab("trace")}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    benchmarkSubTab === "trace"
                      ? "bg-[#1c222e] text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Execution trace
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={benchmarkSubTab === "analytics"}
                  onClick={() => setBenchmarkSubTab("analytics")}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    benchmarkSubTab === "analytics"
                      ? "bg-[#1c222e] text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Cost &amp; accuracy analytics
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={benchmarkSubTab === "security"}
                  onClick={() => setBenchmarkSubTab("security")}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    benchmarkSubTab === "security"
                      ? "bg-[#1c222e] text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Security &amp; audit
                  {runData && runData.security.blocked_rules.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 text-[10px] font-mono tabular-nums">
                      {runData.security.blocked_rules.length}
                    </span>
                  )}
                </button>
              </div>

              {/* Sub-Tab 1: Execution Trace (Primary Centerpiece) */}
              {benchmarkSubTab === "trace" && runData && (
                <ExecutionTraceTable
                  runData={runData}
                  technicalMode={technicalMode}
                />
              )}

              {/* Sub-Tab 2: Cost & Accuracy Analytics */}
              {benchmarkSubTab === "analytics" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7">
                    {benchmarks?.epochs ? (
                      <ParetoChart
                        epochs={benchmarks.epochs}
                        technicalMode={technicalMode}
                      />
                    ) : (
                      <div className="rounded-xl bg-[#11141a] border border-white/[0.08] p-8 text-center text-xs text-zinc-400">
                        Loading benchmark comparison data...
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-5 rounded-xl bg-[#11141a] border border-white/[0.08] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-zinc-100">
                          Architecture comparison
                        </h3>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          10-step workflow economics across models and stages.
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                        Demo data
                      </span>
                    </div>

                    {benchmarks?.epochs && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-white/[0.06] text-[11px] text-zinc-500">
                              <th scope="col" className="py-2 pr-2 font-medium">
                                Configuration
                              </th>
                              <th
                                scope="col"
                                className="py-2 px-2 text-right font-medium"
                              >
                                Cost
                              </th>
                              <th
                                scope="col"
                                className="py-2 px-2 text-right font-medium"
                              >
                                Accuracy
                              </th>
                              <th
                                scope="col"
                                className="py-2 pl-2 text-right font-medium"
                              >
                                Latency
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {benchmarks.epochs.map((ep) => {
                              const isCalibra = ep.name.startsWith("CALIBRA");
                              return (
                                <tr key={ep.name}>
                                  <td className="py-2.5 pr-2 font-medium text-zinc-200">
                                    <span className="inline-flex items-center gap-2">
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                          isCalibra
                                            ? "bg-emerald-400"
                                            : "bg-rose-400"
                                        }`}
                                      />
                                      {formatBenchmarkName(
                                        ep.name,
                                        technicalMode,
                                      )}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-300">
                                    ${ep.cost.toFixed(4)}
                                  </td>
                                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-200">
                                    {ep.accuracy.toFixed(1)}%
                                  </td>
                                  <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-zinc-400">
                                    {ep.latency_s.toFixed(1)}s
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Sub-Tab 3: Security & Audit */}
              {benchmarkSubTab === "security" && runData && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Security Guard Output */}
                  <div className="lg:col-span-7 rounded-xl bg-[#11141a] border border-white/[0.08] p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-zinc-100">
                          Runtime security guard
                        </h3>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          Screens untrusted document payloads and requested
                          tools before model execution.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/25 text-xs font-medium text-amber-300">
                        <ShieldAlert
                          className="w-3.5 h-3.5"
                          strokeWidth={1.75}
                        />
                        {runData.security.blocked_rules.length} threats
                        quarantined
                      </span>
                    </div>

                    <div className="space-y-2">
                      {runData.security.blocked_rules.map((rule, i) => (
                        <div
                          key={i}
                          className="rounded-lg bg-[#0d1015] border border-white/[0.06] px-3.5 py-2.5 text-xs text-rose-200/90 font-mono"
                        >
                          {rule}
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg bg-[#0d1015] border border-white/[0.06] p-3.5 space-y-1 text-xs">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                        Sanitized payload passed downstream
                      </div>
                      <p className="font-mono text-emerald-300/90 leading-relaxed">
                        {runData.security.sanitized_preview}
                      </p>
                    </div>
                  </div>

                  {/* Audit Receipt & Governance Artifacts */}
                  <div className="lg:col-span-5 rounded-xl bg-[#11141a] border border-white/[0.08] p-5 space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-100">
                        Cryptographic audit &amp; exports
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Hash-chained receipts and vendor-neutral governance
                        artifacts for review.
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#0d1015] border border-white/[0.06] p-3.5 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400 font-medium">
                          SHA-256 audit receipt
                        </span>
                        <button
                          type="button"
                          onClick={copyAuditHash}
                          className="inline-flex items-center gap-1 text-[11px] text-zinc-300 hover:text-white"
                        >
                          {copiedHash ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedHash ? "Copied" : "Copy hash"}
                        </button>
                      </div>
                      <div className="font-mono text-[11px] text-zinc-300 break-all leading-relaxed">
                        {runData.audit_receipt.entry_hash}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={openOpaPolicyModal}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#0d1015] hover:bg-[#171b23] border border-white/[0.08] text-xs text-zinc-200 transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <GitPullRequest
                            className="w-4 h-4 text-zinc-400"
                            strokeWidth={1.75}
                          />
                          Review policy pull request (OPA / Rego)
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          openJsonArtifact(
                            "OpenTelemetry / OpenInference Trace",
                            "/api/export/otel",
                          )
                        }
                        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#0d1015] hover:bg-[#171b23] border border-white/[0.08] text-xs text-zinc-200 transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Activity
                            className="w-4 h-4 text-zinc-400"
                            strokeWidth={1.75}
                          />
                          Inspect OpenTelemetry trace
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          openJsonArtifact(
                            "Adaption Labs Training Dataset (JSONL)",
                            "/api/export/adaption-labs",
                          )
                        }
                        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#0d1015] hover:bg-[#171b23] border border-white/[0.08] text-xs text-zinc-200 transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <FileText
                            className="w-4 h-4 text-zinc-400"
                            strokeWidth={1.75}
                          />
                          Inspect training dataset export (JSONL)
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* 1-Click System & Technical Details Drawer */}
      <TechnicalDetailsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        apiBase={API_BASE}
        health={health}
        runData={runData}
        technicalMode={technicalMode}
        onToggleTechnicalMode={() => setTechnicalMode((prev) => !prev)}
        onOpenArtifact={openJsonArtifact}
        onOpenOpaPolicy={openOpaPolicyModal}
      />

      {/* Raw Artifact Inspector Modal */}
      <ArtifactModal
        artifact={modalArtifact}
        onClose={() => setModalArtifact(null)}
      />
    </div>
  );
}
