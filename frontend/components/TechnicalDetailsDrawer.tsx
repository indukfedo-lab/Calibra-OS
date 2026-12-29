"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  FileText,
  GitPullRequest,
  ShieldCheck,
  X,
} from "lucide-react";
import type { HealthStatus, RunResult } from "../lib/types";

interface TechnicalDetailsDrawerProps {
  open: boolean;
  onClose: () => void;
  apiBase: string;
  health: HealthStatus | null;
  runData: RunResult | null;
  technicalMode: boolean;
  onToggleTechnicalMode: () => void;
  onOpenArtifact: (title: string, endpoint: string) => void;
  onOpenOpaPolicy: () => void;
}

export function TechnicalDetailsDrawer({
  open,
  onClose,
  apiBase,
  health,
  runData,
  technicalMode,
  onToggleTechnicalMode,
  onOpenArtifact,
  onOpenOpaPolicy,
}: TechnicalDetailsDrawerProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const copyValue = (key: string, value: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const proxyBase = `${apiBase}/v1`;
  const auditHash = runData?.audit_receipt?.entry_hash ?? "";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="technical-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-[#11141a] border-l border-white/[0.1] flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-blue-400" strokeWidth={1.75} />
            <h2
              id="technical-drawer-title"
              className="text-sm font-semibold text-zinc-100"
            >
              System &amp; technical details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close system and technical details"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* Technical Mode Toggle */}
          <div className="rounded-lg bg-[#0d1015] border border-white/[0.08] p-4 flex items-start justify-between gap-3">
            <div>
              <div className="font-medium text-zinc-100">Technical mode</div>
              <p className="text-zinc-400 mt-0.5 leading-relaxed">
                Reveal internal step identifiers, raw model IDs, conformal
                parameters (α, q̂), and raw JSON payloads inline.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={technicalMode}
              onClick={onToggleTechnicalMode}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                technicalMode ? "bg-blue-600" : "bg-white/[0.14]"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  technicalMode ? "translate-x-4.5" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* Infrastructure Status from /health */}
          <div className="space-y-2.5">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
              Runtime infrastructure (/health)
            </div>
            <div className="rounded-lg bg-[#0d1015] border border-white/[0.08] divide-y divide-white/[0.06]">
              <div className="p-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-zinc-400">
                  <Cpu className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Inference provider
                </span>
                <span className="font-mono text-zinc-200">
                  {health
                    ? health.groq_live_ready
                      ? "Groq LPU (Live)"
                      : "Groq Fallback"
                    : "Unreachable"}
                </span>
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <span className="text-zinc-400">Worker model</span>
                <span className="font-mono text-zinc-200">
                  {health?.worker_model ?? "openai/gpt-oss-20b"}
                </span>
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <span className="text-zinc-400">Escalation model</span>
                <span className="font-mono text-zinc-200">
                  {health?.escalation_model ?? "openai/gpt-oss-120b"}
                </span>
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-zinc-400">
                  <Database className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Database backend
                </span>
                <span className="font-mono text-zinc-200">
                  {health?.db_backend === "supabase_postgres"
                    ? "Supabase PostgreSQL"
                    : health?.db_backend || "Unavailable"}
                </span>
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-zinc-400">
                  <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Persistent ledger
                </span>
                <span className="font-mono text-zinc-200">
                  {typeof health?.persistent_ledger_entries === "number"
                    ? `${health.persistent_ledger_entries} rows`
                    : `${health?.ledger_entries ?? 0} rows`}{" "}
                  ·{" "}
                  {health?.persistent_ledger_valid ??
                  health?.ledger_integrity_valid
                    ? "Valid"
                    : "Unverified"}
                </span>
              </div>
            </div>
          </div>

          {/* API Endpoints & Proxy */}
          <div className="space-y-2.5">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
              API endpoints &amp; drop-in proxy
            </div>
            <div className="rounded-lg bg-[#0d1015] border border-white/[0.08] p-3 space-y-2.5 font-mono text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-400 truncate">
                  BASE_URL={proxyBase}
                </span>
                <button
                  type="button"
                  onClick={() => copyValue("proxy", proxyBase)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 shrink-0"
                >
                  {copiedKey === "proxy" ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedKey === "proxy" ? "Copied" : "Copy"}
                </button>
              </div>
              <div className="pt-2 border-t border-white/[0.06] space-y-1 text-zinc-400">
                <div>POST /api/playground/live-stream (SSE)</div>
                <div>POST /api/apex/run</div>
                <div>GET /api/benchmarks/multi-epoch</div>
                <div>GET /health</div>
              </div>
            </div>
          </div>

          {/* Conformal Calibration & Receipt */}
          {runData && (
            <div className="space-y-2.5">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                Conformal calibration &amp; audit receipt
              </div>
              <div className="rounded-lg bg-[#0d1015] border border-white/[0.08] p-3 space-y-2.5 font-mono text-[11px]">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-zinc-500">PASC α</div>
                    <div className="text-zinc-200 mt-0.5">
                      {runData.pasc.alpha}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">Quantile q̂</div>
                    <div className="text-zinc-200 mt-0.5">
                      {runData.pasc.joint_max_quantile}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">Guaranteed coverage</div>
                    <div className="text-zinc-200 mt-0.5">
                      {(runData.pasc.pasc_guaranteed_coverage * 100).toFixed(1)}
                      %
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">Naive K=10 coverage</div>
                    <div className="text-zinc-200 mt-0.5">
                      {(runData.pasc.naive_independent_coverage * 100).toFixed(
                        1,
                      )}
                      %
                    </div>
                  </div>
                </div>

                {auditHash && (
                  <div className="pt-2 border-t border-white/[0.06] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">SHA-256 receipt</span>
                      <button
                        type="button"
                        onClick={() => copyValue("hash", auditHash)}
                        className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                      >
                        {copiedKey === "hash" ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedKey === "hash" ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <div className="break-all text-zinc-300">{auditHash}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Raw Technical Exports */}
          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
              Technical artifacts
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenArtifact(
                    "Training dataset export (Adaption Labs JSONL)",
                    "/api/export/adaption-labs",
                  )
                }
                className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#0d1015] hover:bg-[#171b23] border border-white/[0.08] text-zinc-200 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <FileText
                    className="w-3.5 h-3.5 text-zinc-400"
                    strokeWidth={1.75}
                  />
                  Inspect Adaption Labs JSONL
                </span>
                <span className="text-[11px] font-mono text-zinc-500">
                  JSON
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenArtifact(
                    "OpenTelemetry / OpenInference trace",
                    "/api/export/otel",
                  )
                }
                className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#0d1015] hover:bg-[#171b23] border border-white/[0.08] text-zinc-200 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Activity
                    className="w-3.5 h-3.5 text-zinc-400"
                    strokeWidth={1.75}
                  />
                  Inspect OpenTelemetry trace
                </span>
                <span className="text-[11px] font-mono text-zinc-500">
                  OTLP
                </span>
              </button>

              {runData && (
                <button
                  type="button"
                  onClick={onOpenOpaPolicy}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#0d1015] hover:bg-[#171b23] border border-white/[0.08] text-zinc-200 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <GitPullRequest
                      className="w-3.5 h-3.5 text-zinc-400"
                      strokeWidth={1.75}
                    />
                    Inspect OPA/Rego policy PR
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500">
                    REGO
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
