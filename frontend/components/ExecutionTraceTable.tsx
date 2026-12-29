"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { RunResult } from "../lib/types";
import {
  formatCheckName,
  formatModelTier,
  formatStepName,
} from "../lib/mappings";
import { InfoTooltip } from "./InfoTooltip";

interface ExecutionTraceTableProps {
  runData: RunResult;
  technicalMode: boolean;
}

export function ExecutionTraceTable({
  runData,
  technicalMode,
}: ExecutionTraceTableProps) {
  const [expandedStep, setExpandedStep] = useState<number | null>(null);

  const toggleRow = (step: number) => {
    setExpandedStep((prev) => (prev === step ? null : step));
  };

  return (
    <div className="rounded-xl bg-[#11141a] border border-white/[0.08] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-zinc-100">
              Execution trace
            </h3>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Simulated benchmark
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Step-by-step routing, cache optimization, and deterministic
            verification. Click any row to inspect technical metadata.
          </p>
        </div>

        {technicalMode && (
          <div className="text-xs font-mono text-zinc-400 bg-[#0d1015] border border-white/[0.08] rounded-lg px-3 py-1.5">
            PASC threshold <span className="normal-case text-zinc-200">q̂</span>{" "}
            = {runData.pasc.joint_max_quantile} ·{" "}
            <span className="normal-case">α</span> = {runData.pasc.alpha}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="border-b border-white/[0.06] text-[11px] font-medium uppercase tracking-wider text-zinc-400 bg-[#0e1116]">
              <th scope="col" className="py-3 pl-5 pr-2 w-10">
                #
              </th>
              <th scope="col" className="py-3 px-3">
                Step
              </th>
              <th scope="col" className="py-3 px-3">
                <span className="inline-flex items-center gap-1">
                  Risk score
                  <InfoTooltip
                    label="Risk score"
                    content="Estimated step uncertainty between 0 and 1. Steps exceeding the calibrated risk threshold escalate automatically to the flagship tier."
                  />
                </span>
              </th>
              <th scope="col" className="py-3 px-3">
                Routed tier
              </th>
              <th scope="col" className="py-3 px-3">
                Cache performance
              </th>
              <th scope="col" className="py-3 px-3 text-right">
                Cost
              </th>
              <th scope="col" className="py-3 px-3">
                Verification
              </th>
              <th scope="col" className="py-3 pl-3 pr-5">
                Fast execution loop
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-xs">
            {runData.steps.map((s) => {
              const isOpen = expandedStep === s.step;
              return (
                <React.Fragment key={s.step}>
                  <tr
                    onClick={() => toggleRow(s.step)}
                    className={`cursor-pointer transition-colors ${
                      isOpen
                        ? "bg-white/[0.04]"
                        : "hover:bg-white/[0.025]"
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-2 font-mono text-zinc-500 tabular-nums">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`Toggle details for step ${s.step}: ${formatStepName(s.name)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRow(s.step);
                        }}
                        className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-200"
                      >
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                        <span>{s.step}</span>
                      </button>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-medium text-zinc-100">
                        {formatStepName(s.name)}
                      </div>
                      {technicalMode && (
                        <div className="font-mono text-[11px] text-zinc-500 mt-0.5">
                          {s.name}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 font-mono tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          s.escalated
                            ? "text-amber-300 font-medium"
                            : "text-zinc-300"
                        }`}
                      >
                        {s.escalated && (
                          <AlertTriangle
                            className="w-3.5 h-3.5 text-amber-400"
                            strokeWidth={1.75}
                          />
                        )}
                        {s.uncertainty.toFixed(2)}
                      </span>
                    </td>

                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          s.escalated
                            ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                            : "bg-white/[0.04] text-zinc-200 border-white/[0.08]"
                        }`}
                      >
                        {formatModelTier(s.selected_model, technicalMode)}
                      </span>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {s.cache_hit && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-300 text-[11px]">
                            <Database className="w-3 h-3" strokeWidth={1.75} />
                            {technicalMode ? "KV-HIT" : "Cache hit"}
                          </span>
                        )}
                        {s.shadow_prefill && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-zinc-300 text-[11px]">
                            {technicalMode ? "SHADOW" : "Pre-warmed"}
                          </span>
                        )}
                        {s.cliff_guard_triggered && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] font-medium">
                            <ShieldAlert
                              className="w-3 h-3"
                              strokeWidth={1.75}
                            />
                            {technicalMode
                              ? "100K-CLIFF-BLOCKED"
                              : "Context limit guarded"}
                          </span>
                        )}
                        {!s.cache_hit &&
                          !s.shadow_prefill &&
                          !s.cliff_guard_triggered && (
                            <span className="text-zinc-500">Standard</span>
                          )}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-200">
                      ${s.cost_usd.toFixed(5)}
                    </td>

                    <td className="py-3.5 px-3">
                      {s.verifier_passed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            strokeWidth={1.75}
                          />
                          Passed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                          <XCircle
                            className="w-3.5 h-3.5"
                            strokeWidth={1.75}
                          />
                          Failed
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 pl-3 pr-5">
                      {s.ace_rule_updated ? (
                        <span className="inline-flex items-center gap-1 text-blue-300 text-[11px] font-medium">
                          <Sparkles className="w-3 h-3" strokeWidth={1.75} />
                          {technicalMode
                            ? s.ace_rule_updated
                            : `Rule updated (${s.ace_rule_updated})`}
                        </span>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                  </tr>

                  {isOpen && (
                    <tr className="bg-[#0d1015]">
                      <td colSpan={8} className="px-5 py-4 border-t border-white/[0.04]">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                          <div className="space-y-1.5">
                            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                              Technical identifiers
                            </div>
                            <div className="font-mono text-zinc-300 space-y-1 text-[11px]">
                              <div>
                                <span className="text-zinc-500">step_id:</span>{" "}
                                {s.name}
                              </div>
                              <div>
                                <span className="text-zinc-500">model:</span>{" "}
                                {s.selected_model}
                              </div>
                              <div>
                                <span className="text-zinc-500">latency:</span>{" "}
                                {s.latency_ms} ms
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                              Risk & token budget
                            </div>
                            <div className="font-mono text-zinc-300 space-y-1 text-[11px]">
                              <div>
                                <span className="text-zinc-500">
                                  u(x) / q̂:
                                </span>{" "}
                                {s.uncertainty.toFixed(4)} /{" "}
                                {s.pasc_quantile.toFixed(4)}
                              </div>
                              <div>
                                <span className="text-zinc-500">
                                  ucci_priority:
                                </span>{" "}
                                {s.ucci_priority}
                              </div>
                              <div>
                                <span className="text-zinc-500">tokens:</span>{" "}
                                {s.input_tokens.toLocaleString()} raw →{" "}
                                {s.effective_input_tokens.toLocaleString()}{" "}
                                effective
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
                              Verification & guardrails
                            </div>
                            <div className="text-zinc-300 space-y-1 text-[11px]">
                              <div className="flex flex-wrap gap-1">
                                {(s.verifier_checks ?? ["schema_gate"]).map(
                                  (chk) => (
                                    <span
                                      key={chk}
                                      className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-zinc-300"
                                    >
                                      {formatCheckName(chk)}
                                    </span>
                                  ),
                                )}
                              </div>
                              {s.cliff_message && s.cliff_guard_triggered && (
                                <p className="text-amber-300/90 leading-relaxed pt-1">
                                  {s.cliff_message}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
