import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CALIBRA OS — Enterprise AI Control Plane",
  description:
    "Risk-calibrated AI routing, deterministic verification, runtime security guardrails, and cryptographic audit governance.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[#0b0d11] text-zinc-100 selection:bg-blue-500/30 selection:text-zinc-100">
        {children}
      </body>
    </html>
  );
}
