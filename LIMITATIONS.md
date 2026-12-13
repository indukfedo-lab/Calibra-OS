# Scientific Limitations & Operational Boundaries — CALIBRA OS

CALIBRA OS is designed for **verifiable, mathematically honest enterprise AI governance**. Rather than claiming unconditional guarantees where statistical theory does not support them, this document states the exact assumptions underlying our conformal risk control, isotonic calibration, continual distillation, and deterministic verification subsystems—and documents how CALIBRA OS mitigates failure modes in production.

---

## 1. The Exchangeability Assumption in PASC Conformal Prediction

Pipeline-Aware Conformal Risk Control (PASC) in [`backend/app/core/conformal.py`](backend/app/core/conformal.py) computes the finite-sample joint-maximum nonconformity quantile across a $K$-step agent pipeline:

$$
M_i = \max_{k \in \{1, \dots, K\}} s_{i,k}, \qquad
\hat{q}_{1-\alpha} = \operatorname{Quantile}_{\frac{\lceil (n+1)(1-\alpha) \rceil}{n}}(M_1, \dots, M_n)
$$

Under **exchangeability** of the calibration trajectories $(M_1, \dots, M_n)$ and a new production trajectory $M_{n+1}$, split conformal prediction provides the exact distribution-free finite-sample guarantee:

$$
\mathbb{P}\!\left(\max_{k=1..K} s_{n+1,k} \le \hat{q}_{1-\alpha}\right) \ge 1 - \alpha
$$

### When the Guarantee Breaks: Extreme Distribution Shift

**Static conformal guarantees DO NOT hold under severe violations of exchangeability.** In real enterprise deployments, exchangeability breaks whenever the production distribution $P_{t}$ diverges sharply from the calibration distribution $P_{\text{cal}}$, including:

1. **Abrupt Covariate / Regime Shift**: New ERP contract templates, M&A entity onboarding with unfamiliar clause structures, tax-code revisions, or sudden market volatility.
2. **Concept Drift & Silent Upstream Model Drift**: Third-party frontier API providers silently updating weights, safety filters, or quantization backends without changing the model ID string, altering the mapping between raw uncertainty $u(x)$ and true error probability $p(y \neq \hat{y} \mid x)$.
3. **Adversarial & Correlated Bursts**: Coordinated prompt-injection campaigns or correlated SIEM alert storms where consecutive trajectories are temporally dependent rather than exchangeable.
4. **Feedback-Loop Induced Shift**: Fast-loop ACE playbook updates and Slow-loop distilled 8B weight rollouts themselves change the model's error distribution, invalidating calibration scores collected on prior epochs.

Formally, under non-exchangeable weighted conformal prediction (Barber et al., 2023), the worst-case coverage deficit is bounded by the weighted total variation distance between calibration and test distributions:

$$
\mathbb{P}\!\left(M_{n+1} \le \hat{q}_{1-\alpha}\right) \ge 1 - \alpha - \sum_{i=1}^{n} \tilde{w}_i \, d_{\mathrm{TV}}\!\left(P_i, P_{n+1}\right)
$$

When $d_{\mathrm{TV}}(P_{\text{cal}}, P_{\text{prod}}) \to 1$ during an extreme regime shock, a **frozen** $\hat{q}_{1-\alpha}$ can experience severe temporary under-coverage (as explicitly demonstrated and asserted in `test_pasc_distribution_shift_causes_static_undercoverage_and_online_recalibration_recovers` in [`backend/tests/test_pasc_sweep.py`](backend/tests/test_pasc_sweep.py)).

---

## 2. How Online Recalibration Handles Distribution Shift

To handle non-stationarity without sacrificing mathematical transparency, CALIBRA OS combines **two complementary online recalibration mechanisms** implemented directly in `PASCConformalEngine`:

### A. Adaptive Conformal Inference (ACI — Gibbs & Candès, 2021)
Implemented in `PASCConformalEngine.adaptive_conformal_update`:

$$
\alpha_{t+1} = \operatorname{clip}\!\left(\alpha_t + \gamma \left(\alpha_{\text{target}} - \operatorname{err}_t\right),\; \alpha_{\min},\; \alpha_{\max}\right)
$$

- When a production trajectory fails deterministic verification or exceeds the conformal threshold ($\operatorname{err}_t = 1$), $\alpha_t$ tightens immediately, lowering the effective escalation threshold and routing more traffic to frontier teacher models (`claude-opus-5-5`).
- Over any horizon $T$—even under **arbitrary or adversarial distribution shifts**—ACI guarantees long-run empirical miscoverage converges to the target SLA rate:

$$
\left|\frac{1}{T}\sum_{t=1}^{T} \operatorname{err}_t - \alpha_{\text{target}}\right| \le \frac{\max(\alpha_1, 1 - \alpha_1) + \gamma}{\gamma T} \xrightarrow{T \to \infty} 0
$$

- **Trade-off**: ACI guarantees *long-run time-averaged* coverage, not *instantaneous single-step* coverage during the exact moment of a discontinuous shock. Choosing step size $\gamma$ trades adaptation speed against cost volatility: larger $\gamma$ recovers faster after a regime jump but induces noisier escalation spikes during stationary periods.

### B. Exponentially Weighted Sliding-Window Recalibration (Non-Exchangeable CP)
Implemented in `PASCConformalEngine.recalibrate_sliding_window`:

- Maintains a bounded window of recent verified trajectories $(M_{t-W+1}, \dots, M_t)$ weighted by exponential decay $w_j = \rho^{t-j}$ ($\rho \in (0, 1)$).
- Stale pre-shift trajectories exponentially lose weight, allowing $\hat{q}_t$ to track gradual drift or recover within $O(\frac{1}{1-\rho})$ observations after a structural break.
- Whenever a new ACE playbook version or distilled 8B specialist checkpoint is promoted via GitOps, CALIBRA OS triggers a mandatory **epoch recalibration reset** so calibration residuals match the active model weights.

---

## 3. Additional Architectural & Verification Limitations

| Subsystem | Known Limitation | CALIBRA OS Safeguard |
| :--- | :--- | :--- |
| **UCCI Isotonic Regression (PAVA)** | Isotonic calibration maps raw uncertainty $u(x) \to \hat{p}_{\text{err}}(x)$ monotonically, but degrades if the upstream uncertainty estimator loses rank-ordering correlation under OOD inputs. | Periodic ECE drift monitoring (`ucci_calibration_report`) triggers automatic PAVA refitting on recent verified escalation pairs; fallback routes conservatively to `claude-opus-5-5`. |
| **Deterministic Verifiers** | Schema checks, `Decimal` accounting reconciliation, and verbatim substring citation gates eliminate structural, arithmetic, and fabricated-quote hallucinations, but **cannot verify ungrounded semantic nuance** or clauses omitted from the provided source bundle. | High-uncertainty or unverified semantic steps are escalated to frontier models and queued for Human-in-the-Loop (HITL) review rather than auto-committed. |
| **OWASP ASI01–ASI10 Regex + Allowlist Guard** | Deterministic pattern rules and strict per-workload tool allowlists achieve 0% bypass on known ASI01–ASI10 classes with zero latency overhead, but novel obfuscated/encoded semantic jailbreaks require defense-in-depth. | Combined with least-privilege tool sandboxing (`AGENT_TOOL_ALLOWLISTS`), mandatory GitOps OPA/Rego human PR approval (`default allow_autonomous_commit = false`), and SHA-256 hash-chained audit logs. |
| **Continual Distillation Overfitting** | Adaption Labs ablations demonstrate modest train-vs-held-out correlation ($r \approx 0.53$), meaning LoRA/DPO fine-tuning can improve in-domain accuracy while degrading out-of-domain generalization. | Strict **Held-Out Regression Gate** (`DualLoopContinualEngine.evaluate_held_out_promotion_gate`) unconditionally rejects any candidate with exact `Decimal` `held_out_delta < 0` or `cross_model_judge_score < 0.92`. |
| **Context-Cliff Compaction** | Compressing contexts above 92% of provider cliff limits (92K Haiku 5.5 / 250.24K GPT-5.6) to 88% preserves KV prefix caches and prevents 2x–5.5x cost spikes, but aggressive compaction could drop long-tail middle-context details if misconfigured. | Compaction targets only non-prefix middle spans and escalates if post-compaction uncertainty $u(x)$ exceeds $\hat{q}_{1-\alpha}$. |

---

## 4. Scientific Integrity Commitment

CALIBRA OS never silently relaxes conformal thresholds or self-modifies production governance policies at runtime. Every policy shift, model promotion, or threshold recalibration is logged in the tamper-evident SHA-256 hash-chained audit ledger (`HashChainedAuditLedger`) and surfaced through GitOps OPA/Rego pull requests requiring explicit human sign-off.
