"use client";

import React from "react";
import {
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { EpochBenchmark } from "../lib/types";
import { formatBenchmarkName } from "../lib/mappings";
import { InfoTooltip } from "./InfoTooltip";

interface ParetoChartProps {
  epochs: EpochBenchmark[];
  technicalMode: boolean;
}

interface ChartPoint extends EpochBenchmark {
  displayName: string;
}

interface CustomLabelProps {
  x?: string | number | null;
  y?: string | number | null;
  value?: unknown;
  index?: number;
}

function renderCalibraLabel(props: CustomLabelProps) {
  const x = Number(props.x ?? 0);
  const y = Number(props.y ?? 0);
  const idx = props.index ?? 0;
  const label = String(props.value ?? "");
  const dyOffsets = [16, 3, -11, -22];
  const dy = dyOffsets[idx % dyOffsets.length];
  return (
    <text
      x={x + 10}
      y={y + dy}
      fill="#6ee7b7"
      fontSize={10.5}
      fontWeight={500}
      textAnchor="start"
    >
      {label}
    </text>
  );
}

function renderBaselineLabel(props: CustomLabelProps) {
  const x = Number(props.x ?? 0);
  const y = Number(props.y ?? 0);
  const label = String(props.value ?? "");
  return (
    <text
      x={x}
      y={y - 10}
      fill="#fda4af"
      fontSize={10.5}
      fontWeight={500}
      textAnchor="middle"
    >
      {label}
    </text>
  );
}

export function ParetoChart({ epochs, technicalMode }: ParetoChartProps) {
  const mapped: ChartPoint[] = epochs.map((e) => ({
    ...e,
    displayName: formatBenchmarkName(e.name, technicalMode),
  }));

  const baselines = mapped.filter((e) => !e.name.startsWith("CALIBRA"));
  const calibraSeries = mapped.filter((e) => e.name.startsWith("CALIBRA"));

  return (
    <div className="rounded-xl bg-[#11141a] border border-white/[0.08] p-5">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-semibold text-zinc-100">
              Cost vs. accuracy frontier
            </h3>
            <InfoTooltip
              label="Cost vs. accuracy frontier"
              content="Compares simulated 10-step workflow cost (USD) against task accuracy (%) for monolithic baseline models versus CALIBRA OS optimization stages."
            />
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Lower cost and higher accuracy toward the top-left indicates better
            efficiency.
          </p>
        </div>
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] font-medium uppercase tracking-wider text-zinc-400">
          Simulated benchmark
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <div className="h-72 min-w-[360px]">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 24, right: 120, bottom: 12, left: 0 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.06)"
              />
              <XAxis
                type="number"
                dataKey="cost"
                name="Cost per run"
                unit="$"
                domain={[0, 0.76]}
                stroke="#71717a"
                tick={{ fill: "#a1a1aa", fontSize: 11 }}
              />
              <YAxis
                type="number"
                dataKey="accuracy"
                name="Task accuracy"
                domain={[86, 100.5]}
                unit="%"
                stroke="#71717a"
                tick={{ fill: "#a1a1aa", fontSize: 11 }}
              />
              <ZAxis range={[120, 120]} />
              <Tooltip
                cursor={{ strokeDasharray: "3 3", stroke: "rgba(255,255,255,0.2)" }}
                contentStyle={{
                  backgroundColor: "#171b23",
                  borderColor: "rgba(255,255,255,0.12)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#f4f4f5",
                }}
                formatter={(val, name) => {
                  const num = Number(val);
                  if (name === "Cost per run" && !Number.isNaN(num)) {
                    return [`$${num.toFixed(4)}`, String(name)];
                  }
                  if (name === "Task accuracy" && !Number.isNaN(num)) {
                    return [`${num.toFixed(1)}%`, String(name)];
                  }
                  return [String(val ?? ""), String(name ?? "")];
                }}
                labelFormatter={(_, payload) =>
                  (payload?.[0]?.payload as ChartPoint | undefined)
                    ?.displayName || ""
                }
              />
              <Legend
                wrapperStyle={{
                  fontSize: "11px",
                  paddingTop: "8px",
                  color: "#a1a1aa",
                }}
              />
              <Scatter
                name="Baselines (Opus / Fable / Static)"
                data={baselines}
                fill="#f43f5e"
              >
                <LabelList
                  dataKey="displayName"
                  content={renderBaselineLabel}
                />
              </Scatter>
              <Scatter
                name="CALIBRA OS (Optimization Stages)"
                data={calibraSeries}
                fill="#34d399"
              >
                <LabelList dataKey="displayName" content={renderCalibraLabel} />
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
