#!/usr/bin/env python3
"""
Policy-Bound Vendor Invoice Reconciler - CLI Runner.

Main entry point for processing invoices through the reconciliation workflow.
Can also run as a simple FastAPI server for HTTP endpoints.
"""

import argparse
import json
import sys
import os
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent))

from app.models import Invoice
from app.graph import create_workflow_from_fixtures
from app.audit import AuditLogger


def process_single_invoice(invoice_id: str, fixtures_path: str = "data/fixtures.json",
                           audit_log_path: str = "audit.jsonl") -> int:
    """Process a single invoice by ID."""
    # Create workflow
    workflow = create_workflow_from_fixtures(fixtures_path, audit_log_path)

    # Load fixtures
    with open(fixtures_path) as f:
        data = json.load(f)

    # Find invoice
    invoice_data = next((inv for inv in data["invoices"] if inv["invoice_id"] == invoice_id), None)
    if not invoice_data:
        print(f"Error: Invoice {invoice_id} not found in fixtures")
        return 1

    invoice = Invoice.from_dict(invoice_data)

    # Process
    print(f"Processing {invoice_id}...")
    result = workflow.process(invoice)

    # Output result
    print(f"\nResult:")
    print(f"  Invoice ID:     {result.invoice_id}")
    print(f"  PO ID:          {result.po_id}")
    print(f"  Vendor ID:      {result.vendor_id}")
    print(f"  Decision:       {result.decision.value}")
    print(f"  Autonomy Mode:  {result.autonomy_mode.value}")
    print(f"  Total Billed:   {result.total_billed}")
    print(f"  Summary:        {result.summary_memo}")

    if result.violations:
        print(f"  Violations:")
        for v in result.violations:
            print(f"    - [{v.rule}] {v.message}")

    if result.redacted_metadata:
        print(f"  Redacted Metadata:")
        for k, v in result.redacted_metadata.items():
            print(f"    {k}: {v}")

    return 0 if result.decision.value == "AUTO_STAGE" else 1


def process_all_invoices(fixtures_path: str = "data/fixtures.json",
                         audit_log_path: str = "audit.jsonl") -> int:
    """Process all invoices from fixtures."""
    workflow = create_workflow_from_fixtures(fixtures_path, audit_log_path)

    with open(fixtures_path) as f:
        data = json.load(f)

    print(f"Processing {len(data['invoices'])} invoices...\n")

    auto_staged = 0
    escalated = 0

    for inv_data in data["invoices"]:
        invoice = Invoice.from_dict(inv_data)
        result = workflow.process(invoice)

        status = "✓ AUTO_STAGE" if result.decision.value == "AUTO_STAGE" else "⚠ ESCALATE"
        print(f"  {invoice.invoice_id}: {status} | {result.autonomy_mode.value} | Total: {result.total_billed}")

        if result.decision.value == "AUTO_STAGE":
            auto_staged += 1
        else:
            escalated += 1

    print(f"\nSummary: {auto_staged} auto-staged, {escalated} escalated")
    return 0


def show_audit_log(audit_log_path: str = "audit.jsonl") -> int:
    """Display audit log contents and statistics."""
    logger = AuditLogger(audit_log_path)

    if not os.path.exists(audit_log_path):
        print(f"Audit log not found: {audit_log_path}")
        return 1

    stats = logger.get_stats()
    print(f"Audit Log: {audit_log_path}")
    print(f"  Total Records:  {stats['total_records']}")
    print(f"  Auto-staged:    {stats['auto_staged']}")
    print(f"  Escalated:      {stats['escalated']}")
    print(f"  Rule Failures:  {stats['rule_failure_counts']}")

    print("\nFull Log:")
    records = logger.read_all()
    for r in records:
        print(f"  {r.timestamp} | {r.invoice_id} | {r.decision.value} | {r.autonomy_mode.value}")

    return 0


def run_evaluation() -> int:
    """Run the evaluation suite."""
    from evals.run_eval import main as eval_main
    return eval_main()


def start_server(host: str = "127.0.0.1", port: int = 8000,
                 fixtures_path: str = "data/fixtures.json",
                 audit_log_path: str = "audit.jsonl") -> int:
    """Start FastAPI server (optional)."""
    try:
        import uvicorn
        from fastapi import FastAPI, HTTPException
        from pydantic import BaseModel
    except ImportError:
        print("FastAPI/uvicorn not installed. Install with: pip install fastapi uvicorn")
        return 1

    workflow = create_workflow_from_fixtures(fixtures_path, audit_log_path)

    app = FastAPI(title="Policy-Bound Vendor Invoice Reconciler")

    class InvoiceRequest(BaseModel):
        invoice_id: str

    @app.post("/api/reconcile")
    async def reconcile_invoice(request: InvoiceRequest):
        with open(fixtures_path) as f:
            data = json.load(f)

        invoice_data = next((inv for inv in data["invoices"] if inv["invoice_id"] == request.invoice_id), None)
        if not invoice_data:
            raise HTTPException(status_code=404, detail=f"Invoice {request.invoice_id} not found")

        invoice = Invoice.from_dict(invoice_data)
        result = workflow.process(invoice)
        return result.to_dict()

    @app.get("/api/audit")
    async def get_audit_log():
        logger = AuditLogger(audit_log_path)
        records = logger.read_all()
        return [r.to_dict() for r in records]

    @app.get("/api/stats")
    async def get_stats():
        logger = AuditLogger(audit_log_path)
        return logger.get_stats()

    print(f"Starting server on http://{host}:{port}")
    uvicorn.run(app, host=host, port=port)
    return 0


def main():
    parser = argparse.ArgumentParser(
        description="Policy-Bound Vendor Invoice Reconciler",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python main.py --all                    # Process all invoices
  python main.py --invoice INV-03         # Process single invoice
  python main.py --audit                  # Show audit log
  python main.py --eval                   # Run evaluation suite
  python main.py --server                 # Start FastAPI server
        """
    )

    parser.add_argument("--invoice", "-i", help="Process specific invoice by ID")
    parser.add_argument("--all", "-a", action="store_true", help="Process all invoices")
    parser.add_argument("--audit", action="store_true", help="Show audit log")
    parser.add_argument("--eval", "-e", action="store_true", help="Run evaluation suite")
    parser.add_argument("--server", "-s", action="store_true", help="Start FastAPI server")
    parser.add_argument("--fixtures", "-f", default="data/fixtures.json", help="Fixtures file path")
    parser.add_argument("--audit-log", default="audit.jsonl", help="Audit log file path")
    parser.add_argument("--host", default="127.0.0.1", help="Server host")
    parser.add_argument("--port", type=int, default=8000, help="Server port")

    args = parser.parse_args()

    if args.eval:
        return run_evaluation()
    elif args.server:
        return start_server(args.host, args.port, args.fixtures, args.audit_log)
    elif args.audit:
        return show_audit_log(args.audit_log)
    elif args.invoice:
        return process_single_invoice(args.invoice, args.fixtures, args.audit_log)
    elif args.all:
        return process_all_invoices(args.fixtures, args.audit_log)
    else:
        parser.print_help()
        return 0


if __name__ == "__main__":
    sys.exit(main())