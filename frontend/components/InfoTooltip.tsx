"use client";

import React, { useId, useState } from "react";
import { Info } from "lucide-react";

interface InfoTooltipProps {
  label: string;
  content: string;
}

export function InfoTooltip({ label, content }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={`Explain ${label}`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        className="inline-flex items-center justify-center rounded text-zinc-500 hover:text-zinc-300 transition-colors p-0.5"
      >
        <Info className="w-3.5 h-3.5" strokeWidth={1.75} />
      </button>
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-40 w-64 rounded-lg bg-[#1c212b] border border-white/12 px-3 py-2 text-xs leading-relaxed text-zinc-200 shadow-xl pointer-events-none"
        >
          {content}
        </span>
      )}
    </span>
  );
}
