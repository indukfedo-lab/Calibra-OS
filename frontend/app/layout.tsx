import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CALIBRA OS — Conformal Proportional-Compute & AI-EBIT Control Plane",
  description:
    "Pipeline-Aware Conformal Risk Control (PASC), UCCI Isotonic Calibration, Context-Cliff Guard, OWASP ASI01–ASI10 Security, and Dual-Loop Continual Distillation.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100">{children}</body>
    </html>
  );
}
