"""
Stateful workflow orchestration - connects Retrieve -> Analyze -> Gate -> Audit.

Implements the 5-stage pipeline from the blueprint:
1. Intake & Masking (guardrails)
2. Data Retrieval (PO + Policy lookup)
3. Analysis (reconciler)
4. Policy Gate (autonomy decision)
5. Output & Audit (structured memo + JSONL log)
"""

from dataclasses import dataclass, field
from typing import Optional
from datetime import datetime
from app.models import (
    PurchaseOrder, VendorPolicy, Invoice, ReconciliationResult,
    AuditRecord, Decision, AutonomyMode
)
from app.guardrails import validate_invoice_structure, mask_metadata
from app.reconciler import Reconciler, create_reconciler_from_fixtures
from app.audit import AuditLogger


@dataclass
class WorkflowState:
    """Mutable state passed through the workflow stages."""
    invoice: Optional[Invoice] = None
    purchase_order: Optional[PurchaseOrder] = None
    vendor_policy: Optional[VendorPolicy] = None
    validation_errors: list[str] = field(default_factory=list)
    reconciliation_result: Optional[ReconciliationResult] = None
    audit_record: Optional[AuditRecord] = None
    current_stage: str = "initialized"


class InvoiceWorkflow:
    """
    Orchestrates the end-to-end invoice reconciliation workflow.

    Stages:
    1. intake_and_mask - Validate structure, mask PII
    2. retrieve_data - Look up PO and vendor policy
    3. analyze - Run deterministic reconciliation
    4. policy_gate - Determine autonomy mode and decision
    5. output_and_audit - Generate memo and write audit log
    """

    def __init__(self, reconciler: Reconciler, audit_logger: AuditLogger):
        self.reconciler = reconciler
        self.audit_logger = audit_logger

    def process(self, invoice: Invoice) -> ReconciliationResult:
        """
        Run the complete workflow on an invoice.

        Returns the reconciliation result with decision and audit record.
        """
        state = WorkflowState(invoice=invoice)

        # Stage 1: Intake & Masking
        state = self._stage_intake_and_mask(state)

        # Stage 2: Data Retrieval
        state = self._stage_retrieve_data(state)

        # Stage 3: Analysis
        state = self._stage_analyze(state)

        # Stage 4: Policy Gate (embedded in analysis)

        # Stage 5: Output & Audit
        state = self._stage_output_and_audit(state)

        return state.reconciliation_result

    def _stage_intake_and_mask(self, state: WorkflowState) -> WorkflowState:
        """Stage 1: Validate invoice structure and mask PII in metadata."""
        state.current_stage = "intake_and_mask"

        # Validate structure
        state.validation_errors = validate_invoice_structure(state.invoice)

        # Mask PII in metadata for safe downstream processing
        if state.invoice.metadata:
            restricted = []
            if state.vendor_policy:
                restricted = state.vendor_policy.restricted_fields
            state.invoice.metadata = mask_metadata(state.invoice.metadata, restricted)

        return state

    def _stage_retrieve_data(self, state: WorkflowState) -> WorkflowState:
        """Stage 2: Look up PO and vendor policy from data store."""
        state.current_stage = "retrieve_data"

        # Look up PO
        state.purchase_order = self.reconciler.purchase_orders.get(state.invoice.po_id)

        # Look up vendor policy
        state.vendor_policy = self.reconciler.vendor_policies.get(state.invoice.vendor_id)

        return state

    def _stage_analyze(self, state: WorkflowState) -> WorkflowState:
        """Stage 3: Run deterministic reconciliation (includes policy gate)."""
        state.current_stage = "analyze"

        if state.validation_errors:
            # Create a failed result for invalid invoices
            state.reconciliation_result = ReconciliationResult(
                invoice_id=state.invoice.invoice_id,
                po_id=state.invoice.po_id,
                vendor_id=state.invoice.vendor_id,
                autonomy_mode=AutonomyMode.L1_ESCALATE,
                decision=Decision.ESCALATE_HUMAN,
                total_billed=state.invoice.total_amount(),
                violations=[],  # Validation errors handled separately
                summary_memo=f"Invoice {state.invoice.invoice_id} failed validation: {'; '.join(state.validation_errors)}",
                redacted_metadata=state.invoice.metadata
            )
        else:
            # Run full reconciliation
            state.reconciliation_result = self.reconciler.reconcile(state.invoice)

        return state

    def _stage_output_and_audit(self, state: WorkflowState) -> WorkflowState:
        """Stage 5: Generate audit record and write to JSONL log."""
        state.current_stage = "output_and_audit"

        result = state.reconciliation_result

        # Build audit record
        audit_record = AuditRecord(
            timestamp=datetime.utcnow().isoformat() + "Z",
            invoice_id=result.invoice_id,
            po_id=result.po_id,
            vendor_id=result.vendor_id,
            autonomy_mode=result.autonomy_mode,
            decision=result.decision,
            rules_checked=self.reconciler.RULE_NAMES,
            rules_passed=[r for r in self.reconciler.RULE_NAMES
                         if r not in [v.rule for v in result.violations]],
            rules_failed=[v.rule for v in result.violations],
            total_billed=result.total_billed,
            violations=result.violations,
            redacted_metadata=result.redacted_metadata
        )

        state.audit_record = audit_record

        # Write to audit log
        self.audit_logger.write(audit_record)

        return state


def create_workflow_from_fixtures(fixtures_path: str, audit_log_path: str = "audit.jsonl") -> InvoiceWorkflow:
    """Factory function to create workflow from fixtures."""
    reconciler = create_reconciler_from_fixtures(fixtures_path)
    audit_logger = AuditLogger(audit_log_path)
    return InvoiceWorkflow(reconciler, audit_logger)