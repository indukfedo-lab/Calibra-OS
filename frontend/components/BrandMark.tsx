"use client";

import React from "react";

export function BrandMark({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="26"
        height="26"
        rx="7"
        fill="#151a24"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="1.25"
      />
      <path
        d="M19.2 9.4A7 7 0 1 0 19.2 18.6"
        stroke="#e4e4e7"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="14"
        y1="14"
        x2="20.5"
        y2="14"
        stroke="#3b82f6"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="14" cy="14" r="2" fill="#3b82f6" />
    </svg>
  );
}
