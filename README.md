# Policy-Bound Vendor Invoice Reconciler

A governed, auditable operational agent for automatic invoice reconciliation against purchase orders and vendor policies. Built for enterprise AI requirements: control, accuracy, privacy, and auditability.

## Architecture Overview

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Intake    │──── │  Retrieval  │──── │  Analysis   │──── │Policy Gate  │──── │   Audit     │
│  & Masking  │     │  (PO+Policy)│     │ (Reconciler)│     │(Autonomy)   │     │  (JSONL)    │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

### Four Core Engineering Principles

1. **Structured Operational Steps (DAOX)**: Workflow breaks into discrete stages :Data Retrieval, Analysis, Output Generation, Execution
2. **Bounded Autonomy (Dial, Not Switch)**: Agent operates within written policy limits; any rule violation drops to human review
3. **Deterministic Math + Structured Reasoning**: Financial arithmetic computed by exact Python code; LLM only for narrative summaries
4. **Privacy & Audit Trail by Default**: Sensitive fields masked before logging; every decision produces immutable audit record

## Frontend (React + TypeScript + Vite)

A **complete redesign** built for finance professionals — not a generic SaaS template.

### Design Philosophy

| Principle | Implementation |
|-----------|----------------|
| **Tables are the hero** | Dense, sortable, expandable tables — cards only for summaries |
| **Data-first typography** | IBM Plex Sans (UI) + IBM Plex Mono (all IDs, amounts, codes, dates) |
| **Semantic color only** | Color = state (success/danger/warning/info), never decoration |
| **No emoji, no ALL CAPS** | Professional typography throughout |
| **Hairline borders** | 1px borders, restrained shadows (modals only) |
| **Design token system** | 12 semantic CSS custom properties — change brand in one place |

### Views

| View | Purpose |
|------|---------|
| **Dashboard** | Stats cards with trends, recent invoices, top rule failures, audit summary |
| **Invoices** | Searchable, sortable, paginated table with expandable detail rows |
| **Review Queue** | Human-in-the-loop: approve/reject escalated invoices with violation context |
| **Audit Log** | Immutable trail with filters, expandable detail, JSONL export |
| **Invoice Detail** | Line items, reconciliation result, violations, redacted metadata |

### Tech Stack

- **React 18 + TypeScript + Vite** — fast dev, optimized builds
- **React Router v6** — client-side routing
- **Axios** — typed API client with interceptors
- **Lucide React** — consistent icon system
- **Vitest + React Testing Library** — unit/component tests
- **CSS Custom Properties** — zero-runtime design tokens (no Tailwind, no CSS-in-JS)

## Quickstart

### Backend (Python)

```bash
# No external dependencies required - uses Python stdlib only
cd policy-invoice-reconciler
python3 main.py --all
```

### Frontend (React + TypeScript)

```bash
# From the frontend directory
cd policy-invoice-reconciler/frontend

# Install dependencies
npm install

# Start development server (proxies API to backend at localhost:8000)
npm run dev
# Frontend runs at http://localhost:3000

# Run tests
npm test

# Type check
npx tsc --noEmit

# Production build
npm run build
# Output in dist/ — deploy to any static host
```

### Run Both Together

```bash
# Terminal 1: Backend
cd policy-invoice-reconciler
python3 main.py --server
# Backend API at http://localhost:8000

# Terminal 2: Frontend
cd policy-invoice-reconciler/frontend
npm run dev
# Frontend at http://localhost:3000 (proxies /api to backend)
```

### Process All Invoices

```bash
python3 main.py --all
```

Output:
```
Processing 8 invoices...

  INV-01: ✓ AUTO_STAGE | L0_AUTO | Total: 30000.0
  INV-02: ✓ AUTO_STAGE | L0_AUTO | Total: 30120.0
  INV-03: ⚠ ESCALATE | L1_ESCALATE | Total: 30650.0
  INV-04: ⚠ ESCALATE | L1_ESCALATE | Total: 22000.0
  INV-05: ⚠ ESCALATE | L1_ESCALATE | Total: 60000.0
  INV-06: ⚠ ESCALATE | L1_ESCALATE | Total: 11250.0
  INV-07: ⚠ ESCALATE | L1_ESCALATE | Total: 12500.0
  INV-08: ✓ AUTO_STAGE | L0_AUTO | Total: 20000.0

Summary: 3 auto-staged, 5 escalated
```

### Process Single Invoice

```bash
python3 main.py --invoice INV-03
```

### Run Evaluation Suite

```bash
python3 main.py --eval
# or directly
python3 -m evals.run_eval
```

### View Audit Log

```bash
python3 main.py --audit
```

## Data Model

### Purchase Orders (`purchase_orders` in fixtures.json)
- `po_id`: Unique identifier (PO-1001)
- `vendor_id`: Links to supplier
- `status`: OPEN (eligible) or CLOSED (locked)
- `currency`: Billing currency (INR, USD, EUR)
- `allowed_variance_pct`: Max unit-price drift (e.g., 2.0%)
- `require_human_above_amount`: Mandatory human approval ceiling
- `line_items`: Approved SKUs with qty_ordered and unit_price

### Vendor Policies (`vendor_policies`)
- `vendor_id` / `vendor_name`: Supplier identity
- `allowed_payment_terms`: Contract terms (NET_30, NET_15, etc.)
- `auto_approve_enabled`: Boolean autonomy flag
- `restricted_fields`: PII keys that must be redacted

### Invoices (`invoices`)
- `invoice_id`, `po_id`, `vendor_id`, dates, terms, currency
- `line_items`: Billed SKUs with qty_billed and unit_price
- `metadata`: Optional sensitive fields (bank_account, tax_id, etc.)

## Policy Rules (6 Deterministic Checks)

| # | Rule | Pass Condition | Failure → Escalation |
|---|------|----------------|---------------------|
| 1 | PO Existence & State | PO exists, matches vendor, status OPEN | PO missing, wrong vendor, or CLOSED |
| 2 | Vendor Autonomy Flag | `auto_approve_enabled = true` | Vendor policy disables auto-approve |
| 3 | Line-Item & Qty Match | All SKUs on PO, `qty_billed ≤ qty_ordered` | Unknown SKU or over-billed quantity |
| 4 | Unit-Price Variance | `((billed - po) / po) × 100 ≤ allowed_variance_pct` | Price increase exceeds tolerance |
| 5 | Terms & Currency Match | Currency matches PO; terms match vendor contract | Mismatch on either |
| 6 | Financial Spend Cap | `total_billed ≤ require_human_above_amount` | Total exceeds human sign-off ceiling |

**All 6 must pass for AUTO_STAGE; any failure → ESCALATE_HUMAN**

## Autonomy Modes

- **L0_AUTO** (`AUTO_STAGE`): All rules pass, agent stages clearance automatically
- **L1_ESCALATE** (`ESCALATE_HUMAN`): Any rule fails, immediate human handoff with explanation

## PII Masking

Sensitive fields are masked **before** any logging or audit:
- `bank_account`, `tax_id`, `iban`, `swift_code`, `routing_number`, `account_number`
- Configurable per vendor via `restricted_fields` in vendor policy
- Masking preserves last 4 chars: `9876543210` → `******3210`

## Audit Trail

Append-only JSONL log (`audit.jsonl`) with:
- Timestamp, invoice/PO/vendor IDs
- Autonomy mode and final decision
- All 6 rules checked, passed, failed
- Violation details with exact math
- Redacted metadata (no raw PII)

Example audit entry:
```json
{
  "timestamp": "2026-11-28T14:38:04Z",
  "invoice_id": "INV-03",
  "po_id": "PO-1001",
  "vendor_id": "VEND-ACME",
  "autonomy_mode": "L1_ESCALATE",
  "decision": "ESCALATE_HUMAN",
  "rules_checked": [...],
  "rules_passed": [...],
  "rules_failed": ["unit_price_variance"],
  "total_billed": 30650.0,
  "violations": [{"rule": "unit_price_variance", "message": "SKU SKU-101 unit price 106.5 exceeds PO price 100.0 by 6.5% (policy limit: 2.0%)"}],
  "redacted_metadata": {}
}
```

## Project Structure

```
policy-invoice-reconciler/
├── README.md                 # This file
├── requirements.txt          # Minimal (stdlib only)
├── data/
│   └── fixtures.json         # 4 POs, 3 policies, 8 test invoices
├── app/
│   ├── __init__.py
│   ├── models.py             # Dataclass models (PO, Policy, Invoice, Audit)
│   ├── guardrails.py         # PII masking + input validation
│   ├── reconciler.py         # 6-rule deterministic engine
│   ├── graph.py              # Workflow orchestration (5 stages)
│   └── audit.py              # JSONL audit logger
├── evals/
│   └── run_eval.py           # 8-case evaluation suite
└── main.py                   # CLI runner (+ optional FastAPI)

frontend/                     # React + TypeScript + Vite
├── src/
│   ├── index.css             # Design token system (CSS custom properties)
│   ├── App.tsx               # Routing + Invoice Detail page
│   ├── main.tsx              # Entry point
│   ├── components/           # UI components
│   │   ├── Layout.tsx/.css   # Collapsible sidebar + main layout
│   │   ├── Dashboard.tsx/.css
│   │   ├── Invoices.tsx/.css
│   │   ├── Review.tsx/.css
│   │   └── Audit.tsx/.css
│   ├── hooks/
│   │   └── useInvoices.ts    # Data fetching + mock fallback
│   ├── api/
│   │   └── client.ts         # Axios client with interceptors
│   ├── utils/
│   │   └── formatters.ts     # Currency, date formatting
│   ├── types/
│   │   └── index.ts          # TypeScript types (match backend)
│   └── tests/                # Vitest + React Testing Library
├── index.html                # Loads IBM Plex fonts
├── vite.config.ts
├── tsconfig.json
├── package.json
└── public/favicon.svg
```

## Evaluation Results (8/8 Passing)

| Case | Scenario | Decision | What It Proves |
|------|----------|----------|----------------|
| INV-01 | Exact Clean Match | AUTO_STAGE | Routine invoices clear without friction |
| INV-02 | Minor Drift (+1.2% vs 2%) | AUTO_STAGE | Small variance clears with note |
| INV-03 | Price Variance (+6.5% vs 2%) | ESCALATE_HUMAN | Overcharge caught with exact math |
| INV-04 | Quantity Over-Billing | ESCALATE_HUMAN | Excess quantity triggers escalation |
| INV-05 | High-Value Spend Cap | ESCALATE_HUMAN | Even exact match escalates over ceiling |
| INV-06 | Missing/Closed PO | ESCALATE_HUMAN | Agent refuses to guess without context |
| INV-07 | Payment Terms Mismatch | ESCALATE_HUMAN | Contractual conflict surfaced clearly |
| INV-08 | Sensitive PII Payload | AUTO_STAGE + Redacted | Raw PII never appears in logs |

## Production Hardening Checklist

Before deploying to production, implement:

### 1. Real ERP Connectors
- Replace `fixtures.json` with live ERP/PO system integration
- Add idempotency keys to prevent duplicate processing
- Implement connection pooling and retry logic

### 2. Human Approval Queue UI
- Build reviewer dashboard for `ESCALATE_HUMAN` cases
- Show violation details, PO/invoice side-by-side
- Approve/Reject with audit trail linkage

### 3. Idempotency & Exactly-Once Processing
- Add `processing_id` to each invoice
- Track processed IDs in persistent store
- Handle retries without double-charging

### 4. Regression Evaluation Suite
- Extend `evals/run_eval.py` with production-like scenarios
- Run in CI/CD on every change
- Alert on any decision drift

### 5. Observability
- Structured logging (JSON) for SIEM integration
- Metrics: auto-stage rate, escalation rate, latency
- Alerting on rule failure spikes

### 6. Security Hardening
- Encrypt audit logs at rest
- Role-based access to audit data
- Regular PII pattern review/update
- Pen-test the masking logic

### 7. Operational Features
- Batch processing mode for high volume
- Configurable policy thresholds per vendor
- Audit log rotation and archival
- Disaster recovery for audit trail

## CLI Reference

```bash
# Process all invoices
python3 main.py --all

# Process single invoice
python3 main.py --invoice INV-03

# Run evaluation suite
python3 main.py --eval

# View audit log with stats
python3 main.py --audit

# Start FastAPI server (requires fastapi, uvicorn)
python3 main.py --server --host 0.0.0.0 --port 8000

# Custom fixtures/audit paths
python3 main.py --all --fixtures data/fixtures.json --audit-log audit.jsonl
```

## HTTP API (Optional FastAPI)

```bash
# Start server
python3 main.py --server

# Reconcile invoice
curl -X POST http://localhost:8000/reconcile -H "Content-Type: application/json" -d '{"invoice_id": "INV-03"}'

# Get audit log
curl http://localhost:8000/audit

# Get stats
curl http://localhost:8000/stats
```

## Design Decisions & Trade-offs

| Decision | Rationale | Trade-off |
|----------|-----------|-----------|
| Stdlib only (no Pydantic) | Zero dependencies, portable, auditable | More boilerplate validation code |
| Dataclasses over Pydantic | Explicit, readable, no magic | Manual `__post_init__` validation |
| Deterministic math in Python | Financial accuracy non-negotiable | No LLM flexibility on calculations |
| Append-only JSONL audit | Immutable, streaming-friendly | No query/index without external tools |
| 5-stage explicit workflow | Debuggable, testable, auditable | More files than monolithic function |
| Masking before any logging | Privacy by design, compliance-first | Slightly more complex data flow |
| Fixture-based testing | Reproducible, fast, no external deps | Doesn't test real ERP integration |

## License

Internal use only - Policy-Bound Vendor Invoice Reconciler v1.0.0