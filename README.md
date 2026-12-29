# CALIBRA OS — Conformal Proportional-Compute & AI-EBIT Control Plane

CALIBRA OS is a production monorepo implementing **Pipeline-Aware Conformal Risk Control (PASC)**, **UCCI Isotonic Calibration (PAVA)**, **Exact `Decimal` Context-Cliff Guard** (Haiku 5.5 100K 5x/5.5x cliff & GPT-5.6 272K 2x cliff), **OWASP ASI01–ASI10 Runtime Quarantine**, **Deterministic Verification Gates**, **Dual-Loop Continual Distillation (ACE + Adaption Labs + Held-Out Regression Gate)**, and **SHA-256 Hash-Chained Audit & GitOps OPA/Rego Governance**.

## Live Deployment

- **Live Control Plane (Vercel):** https://calibra-os-lovat.vercel.app
- **Live Backend Health Check (Render):** https://calibra-os.onrender.com/health
  _(Note: Hosted on Render Free Tier — if waking from idle, the first request may take ~30–50 seconds.)_

## Monorepo Structure

```text
calibra-os/
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI Control Plane + OpenAI-compatible /v1/chat/completions proxy
│   │   └── core/
│   │       ├── conformal.py       # PASC joint-max quantile, Online ACI/sliding-window, UCCI PAVA, ECE, Bootstrap CI
│   │       ├── pricing.py         # Exact Decimal pricing & Context-Cliff Guard (Haiku 5.5 / GPT-5.6)
│   │       ├── cache_router.py    # SAAR + ShadowPrefill KV-Cache Router & OWASP ASI01–ASI10 Guard
│   │       ├── verifiers.py       # Schema, exact Decimal math, and verbatim span citation gates
│   │       ├── dual_loop.py       # Fast-Loop ACE Playbook + Slow-Loop Adaption Labs + Held-Out Regression Gate
│   │       └── governance.py      # SHA-256 Hash-Chained Audit Ledger, OPA/Rego PRs, OTel/OpenInference, VDD PDF
│   ├── tests/                     # 200+ deterministic offline parameterized pytest cases (zero mocks)
│   ├── Dockerfile                 # Hardened non-root Python 3.12 production container
│   ├── pytest.ini
│   └── requirements.txt
├── frontend/                      # Next.js 16 + TypeScript + Tailwind + Recharts Apex Lab UI (Vercel-ready)
├── .github/workflows/ci.yml       # CI pipeline: backend pytest + frontend lint & Next.js build
├── LIMITATIONS.md                 # Scientific disclosure of conformal exchangeability & online recalibration
├── render.yaml                    # 1-click Render Blueprint deployment for backend
└── railway.json                   # 1-click Railway deployment for backend
```

## Quick Start (Local)

### Backend (FastAPI + Deterministic Pytest Suite)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
pytest -v
uvicorn app.main:app --reload --port 8000
```

### Frontend (Next.js 16 Apex Lab)

```bash
cd frontend
npm ci
npm run lint
npm run build
npm run dev
```

Set `NEXT_PUBLIC_API_URL` (default: `http://localhost:8000`) when pointing the frontend to a deployed backend.

## 1-Click Deployment

- **Backend (Render)**: Connect repository using [`render.yaml`](render.yaml) (uses `backend/Dockerfile` with `/health` check).
- **Backend (Railway)**: Connect repository using [`railway.json`](railway.json) (uses `backend/Dockerfile` with `/health` check).
- **Frontend (Vercel)**: Import repository with **Root Directory** set to `frontend` and set `NEXT_PUBLIC_API_URL` to your deployed backend URL.

## Scientific Limitations

See [`LIMITATIONS.md`](LIMITATIONS.md) for a formal discussion of conformal prediction's exchangeability assumption under extreme distribution shift and how online recalibration (ACI + exponentially weighted sliding-window quantiles) mitigates coverage degradation.

## Third-Party Components & Disclosure

All core orchestration logic, conformal calibration routines (`conformal.py`), exact `Decimal` pricing & context-cliff guards (`pricing.py`), OWASP ASI runtime screening (`cache_router.py`), deterministic verification gates (`verifiers.py`), dual-loop distillation logic (`dual_loop.py`), audit ledger chaining (`governance.py`), and enterprise UI components were built during the December 2026 hackathon submission window.

This project integrates and credits the following third-party open-source libraries, cloud platforms, APIs, and pre-trained models:

- **Frontend:** Next.js 16, React, TypeScript, Tailwind CSS, Recharts, Lucide React (deployed on Vercel).
- **Backend:** FastAPI, Uvicorn, Pydantic, SQLAlchemy, `psycopg`, `pytest` (deployed on Render).
- **Live Inference & Pre-Trained Models:** Groq LPU API serving `openai/gpt-oss-20b` (primary worker) and `openai/gpt-oss-120b` (high-risk escalation).
- **Database:** Supabase PostgreSQL for persistent ERP invoice records and hash-chained SHA-256 audit receipts.
- **Standards & Governance Formats:** OWASP Agentic Security (ASI01–ASI10) taxonomy, OpenTelemetry (OTLP), Open Policy Agent (OPA/Rego), and Adaption Labs JSONL dataset schema.
