"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import type { ArtifactModalData } from "../lib/types";

interface ArtifactModalProps {
  artifact: ArtifactModalData | null;
  onClose: () => void;
}

export function ArtifactModal({ artifact, onClose }: ArtifactModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!artifact) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [artifact, onClose]);

  if (!artifact) return null;

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(artifact.body).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="artifact-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-[#11141a] border border-white/[0.12] rounded-xl max-w-3xl w-full max-h-[82vh] flex flex-col shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/[0.08]">
          <div className="min-w-0">
            <h3
              id="artifact-modal-title"
              className="text-sm font-semibold text-zinc-100 truncate"
            >
              {artifact.title}
            </h3>
            {artifact.subtitle && (
              <p className="text-xs text-zinc-400 mt-0.5 truncate">
                {artifact.subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs text-zinc-200 transition-colors"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <pre className="p-5 text-xs font-mono text-zinc-300 overflow-auto leading-relaxed bg-[#0b0d11] rounded-b-xl">
          {artifact.body}
        </pre>
      </div>
    </div>
  );
}
