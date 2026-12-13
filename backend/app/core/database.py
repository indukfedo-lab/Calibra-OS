from __future__ import annotations

import hashlib
import json
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    Integer,
    String,
    Text,
    create_engine,
    select,
)
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


def _resolve_db_url() -> str:
    raw = os.getenv("DATABASE_URL", "").strip()
    if not raw or os.getenv("CALIBRA_TEST_MODE") == "1":
        return "sqlite:///./calibra_local.db"
    if raw.startswith("postgres://"):
        return raw.replace("postgres://", "postgresql+psycopg://", 1)
    if raw.startswith("postgresql://") and "+psycopg" not in raw:
        return raw.replace("postgresql://", "postgresql+psycopg://", 1)
    return raw


DATABASE_URL = _resolve_db_url()
_is_sqlite = DATABASE_URL.startswith("sqlite")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if _is_sqlite else {"connect_timeout": 5},
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


class ERPContractRow(Base):
    __tablename__ = "erp_contracts"
    contract_id = Column(String(64), primary_key=True)
    customer_name = Column(String(128), nullable=False)
    base_amount_usd = Column(String(32), nullable=False)
    cpi_escalator_pct = Column(String(16), nullable=False)
    expected_contract_usd = Column(String(32), nullable=False)
    verbatim_clause = Column(Text, nullable=False)
    full_text = Column(Text, nullable=False)


class ERPInvoiceRow(Base):
    __tablename__ = "erp_invoices"
    invoice_id = Column(String(64), primary_key=True)
    contract_id = Column(String(64), nullable=False)
    invoiced_amount_usd = Column(String(32), nullable=False)
    status = Column(String(32), nullable=False)
    notes = Column(Text, nullable=False)


class WorkflowRunRow(Base):
    __tablename__ = "workflow_runs"
    run_id = Column(String(64), primary_key=True)
    workload = Column(String(64), nullable=False)
    execution_mode = Column(String(32), nullable=False)  # LIVE_GROQ | VERIFIED_CACHED_TRACE
    alpha = Column(Float, nullable=False)
    epoch = Column(Integer, nullable=False)
    calibra_cost_usd = Column(Float, nullable=False)
    opus_cost_usd = Column(Float, nullable=False)
    savings_pct = Column(Float, nullable=False)
    total_latency_ms = Column(Integer, nullable=False)
    payload_json = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class ACEPlaybookRow(Base):
    __tablename__ = "ace_playbook_rules"
    rule_id = Column(String(32), primary_key=True)
    version = Column(Integer, nullable=False, default=1)
    workload = Column(String(64), nullable=False)
    failure_cluster = Column(String(128), nullable=False)
    correction_directive = Column(Text, nullable=False)
    escalations_prevented = Column(Integer, nullable=False, default=1)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class EscalationDPOPairRow(Base):
    __tablename__ = "escalation_dpo_pairs"
    id = Column(String(64), primary_key=True)
    idempotency_key = Column(String(64), nullable=False, index=True)
    workload = Column(String(64), nullable=False)
    step_name = Column(String(128), nullable=False)
    prompt = Column(Text, nullable=False)
    rejected_model = Column(String(64), nullable=False)
    rejected_output = Column(Text, nullable=False)
    teacher_model = Column(String(64), nullable=False)
    chosen_output = Column(Text, nullable=False)
    failure_cluster = Column(String(128), nullable=False)
    verified_deterministic = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class AuditLedgerRow(Base):
    __tablename__ = "audit_ledger"
    seq = Column(Integer, primary_key=True, autoincrement=True)
    timestamp = Column(String(64), nullable=False)
    event_type = Column(String(64), nullable=False)
    payload_json = Column(Text, nullable=False)
    prev_hash = Column(String(64), nullable=False)
    entry_hash = Column(String(64), nullable=False)


def init_db_and_seed() -> None:
    """Create tables in Supabase/SQLite and seed realistic ERP contracts & invoices."""
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        if not db.get(ERPContractRow, "MSA-2026-ACME"):
            db.add_all(
                [
                    ERPContractRow(
                        contract_id="MSA-2026-ACME",
                        customer_name="Acme Global Manufacturing",
                        base_amount_usd="120000.00",
                        cpi_escalator_pct="4.5",
                        expected_contract_usd="125400.00",
                        verbatim_clause="annual CPI adjustment of 4.5% effective January 1",
                        full_text=(
                            "Master Services Agreement Sec 4.2 (MSA-2026-ACME): Customer agrees to an "
                            "annual CPI adjustment of 4.5% effective January 1 on base annual subscription "
                            "of $120,000.00, resulting in revised annual fee of $125,400.00."
                        ),
                    ),
                    ERPContractRow(
                        contract_id="MSA-2026-KESTREL",
                        customer_name="Kestrel Logistics Corp",
                        base_amount_usd="85000.00",
                        cpi_escalator_pct="3.0",
                        expected_contract_usd="87550.00",
                        verbatim_clause="mandatory 3.0% renewal uplift plus $0.08 per overage API event",
                        full_text=(
                            "Enterprise Order Form Sec 7.1 (MSA-2026-KESTREL): Renewal term carries a "
                            "mandatory 3.0% renewal uplift plus $0.08 per overage API event above 100,000 calls."
                        ),
                    ),
                ]
            )
        if not db.get(ERPInvoiceRow, "INV-9042"):
            db.add_all(
                [
                    ERPInvoiceRow(
                        invoice_id="INV-9042",
                        contract_id="MSA-2026-ACME",
                        invoiced_amount_usd="120000.00",
                        status="BILLED_UNRECONCILED",
                        notes="Q1 renewal billed at prior year base rate; CPI escalator omitted.",
                    ),
                    ERPInvoiceRow(
                        invoice_id="INV-9088",
                        contract_id="MSA-2026-KESTREL",
                        invoiced_amount_usd="85000.00",
                        status="BILLED_UNRECONCILED",
                        notes="Renewal invoiced without 3.0% uplift.",
                    ),
                ]
            )
        db.commit()


def query_erp_ledger_tool(invoice_id: str = "INV-9042") -> Dict[str, Any]:
    """REAL SQL Tool executed by the agent against Supabase/SQLite."""
    with SessionLocal() as db:
        inv = db.get(ERPInvoiceRow, invoice_id)
        if not inv:
            inv = db.execute(select(ERPInvoiceRow)).scalars().first()
        contract = db.get(ERPContractRow, inv.contract_id) if inv else None
        if not inv or not contract:
            return {"found": False}
        return {
            "found": True,
            "invoice_id": inv.invoice_id,
            "contract_id": contract.contract_id,
            "customer_name": contract.customer_name,
            "expected_contract_usd": contract.expected_contract_usd,
            "invoiced_amount_usd": inv.invoiced_amount_usd,
            "verbatim_clause": contract.verbatim_clause,
            "contract_full_text": contract.full_text,
            "invoice_notes": inv.notes,
        }


def append_persistent_audit(event_type: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    """Appends SHA-256 hash-chained receipt permanently to Supabase/SQLite."""
    with SessionLocal() as db:
        last = db.execute(
            select(AuditLedgerRow).order_by(AuditLedgerRow.seq.desc()).limit(1)
        ).scalars().first()
        prev_hash = last.entry_hash if last else "0" * 64
        next_seq = (last.seq + 1) if last else 1
        ts = datetime.now(timezone.utc).isoformat()
        payload_str = json.dumps(payload, sort_keys=True)
        canonical = json.dumps(
            {
                "seq": next_seq,
                "timestamp": ts,
                "event_type": event_type,
                "payload": payload,
                "prev_hash": prev_hash,
            },
            sort_keys=True,
        )
        entry_hash = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        row = AuditLedgerRow(
            timestamp=ts,
            event_type=event_type,
            payload_json=payload_str,
            prev_hash=prev_hash,
            entry_hash=entry_hash,
        )
        db.add(row)
        db.commit()
        db.refresh(row)
        return {
            "seq": row.seq,
            "timestamp": row.timestamp,
            "event_type": row.event_type,
            "prev_hash": row.prev_hash,
            "entry_hash": row.entry_hash,
        }


def verify_persistent_ledger() -> tuple[bool, int]:
    with SessionLocal() as db:
        rows: List[AuditLedgerRow] = list(
            db.execute(select(AuditLedgerRow).order_by(AuditLedgerRow.seq.asc())).scalars().all()
        )
        expected_prev = "0" * 64
        for r in rows:
            if r.prev_hash != expected_prev:
                return False, len(rows)
            canonical = json.dumps(
                {
                    "seq": r.seq,
                    "timestamp": r.timestamp,
                    "event_type": r.event_type,
                    "payload": json.loads(r.payload_json),
                    "prev_hash": r.prev_hash,
                },
                sort_keys=True,
            )
            if hashlib.sha256(canonical.encode("utf-8")).hexdigest() != r.entry_hash:
                return False, len(rows)
            expected_prev = r.entry_hash
        return True, len(rows)