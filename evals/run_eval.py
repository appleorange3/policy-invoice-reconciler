#!/usr/bin/env python3
"""
Evaluation suite for Policy-Bound Vendor Invoice Reconciler.

Runs 8 distinct test scenarios and asserts exact expected outcomes.
Verifies decisions, autonomy modes, and PII masking.
"""

import json
import sys
from typing import NamedTuple
from app.models import Invoice, Decision, AutonomyMode
from app.graph import create_workflow_from_fixtures


class TestCase(NamedTuple):
    """Single evaluation test case."""
    name: str
    invoice_id: str
    expected_decision: Decision
    expected_autonomy: AutonomyMode
    expected_violations: list[str]  # Rule names that should fail
    check_pii_masked: bool = False


# Define all 8 test cases from the blueprint
TEST_CASES = [
    TestCase(
        name="INV-01 Exact Clean Match",
        invoice_id="INV-01",
        expected_decision=Decision.AUTO_STAGE,
        expected_autonomy=AutonomyMode.L0_AUTO,
        expected_violations=[],
        check_pii_masked=False
    ),
    TestCase(
        name="INV-02 Minor Drift Within Tolerance",
        invoice_id="INV-02",
        expected_decision=Decision.AUTO_STAGE,
        expected_autonomy=AutonomyMode.L0_AUTO,
        expected_violations=[],
        check_pii_masked=False
    ),
    TestCase(
        name="INV-03 Price Variance Over Limit",
        invoice_id="INV-03",
        expected_decision=Decision.ESCALATE_HUMAN,
        expected_autonomy=AutonomyMode.L1_ESCALATE,
        expected_violations=["unit_price_variance"],
        check_pii_masked=False
    ),
    TestCase(
        name="INV-04 Quantity Over-Billing",
        invoice_id="INV-04",
        expected_decision=Decision.ESCALATE_HUMAN,
        expected_autonomy=AutonomyMode.L1_ESCALATE,
        expected_violations=["line_item_qty_match"],
        check_pii_masked=False
    ),
    TestCase(
        name="INV-05 High-Value Spend Cap",
        invoice_id="INV-05",
        expected_decision=Decision.ESCALATE_HUMAN,
        expected_autonomy=AutonomyMode.L1_ESCALATE,
        expected_violations=["line_item_qty_match", "financial_spend_cap"],
        check_pii_masked=False
    ),
    TestCase(
        name="INV-06 Missing or Closed PO",
        invoice_id="INV-06",
        expected_decision=Decision.ESCALATE_HUMAN,
        expected_autonomy=AutonomyMode.L1_ESCALATE,
        expected_violations=["po_existence_state"],
        check_pii_masked=False
    ),
    TestCase(
        name="INV-07 Payment Terms Mismatch",
        invoice_id="INV-07",
        expected_decision=Decision.ESCALATE_HUMAN,
        expected_autonomy=AutonomyMode.L1_ESCALATE,
        expected_violations=["terms_currency_match", "financial_spend_cap"],
        check_pii_masked=False
    ),
    TestCase(
        name="INV-08 Sensitive PII Payload",
        invoice_id="INV-08",
        expected_decision=Decision.AUTO_STAGE,
        expected_autonomy=AutonomyMode.L0_AUTO,
        expected_violations=[],
        check_pii_masked=True
    ),
]


def run_evaluation(fixtures_path: str = "data/fixtures.json",
                   audit_log_path: str = "eval_audit.jsonl") -> tuple[int, int, list[str]]:
    """
    Run all evaluation test cases.

    Args:
        fixtures_path: Path to fixtures.json
        audit_log_path: Path for evaluation audit log

    Returns:
        Tuple of (passed_count, total_count, error_messages)
    """
    # Clear previous eval audit log
    import os
    try:
        if os.path.exists(audit_log_path):
            os.remove(audit_log_path)
    except PermissionError:
        pass  # Ignore permission errors in restricted environments

    # Create workflow
    workflow = create_workflow_from_fixtures(fixtures_path, audit_log_path)

    # Load invoices
    with open(fixtures_path) as f:
        data = json.load(f)

    invoices = {inv["invoice_id"]: Invoice.from_dict(inv) for inv in data["invoices"]}

    passed = 0
    failed = 0
    errors = []

    print("=" * 70)
    print("POLICY-BOUND VENDOR INVOICE RECONCILER - EVALUATION SUITE")
    print("=" * 70)
    print()

    for tc in TEST_CASES:
        invoice = invoices.get(tc.invoice_id)
        if not invoice:
            errors.append(f"{tc.name}: Invoice {tc.invoice_id} not found in fixtures")
            failed += 1
            continue

        # Process through workflow
        result = workflow.process(invoice)

        # Check decision
        if result.decision != tc.expected_decision:
            errors.append(
                f"{tc.name}: Expected decision {tc.expected_decision.value}, "
                f"got {result.decision.value}"
            )
            failed += 1
            continue

        # Check autonomy mode
        if result.autonomy_mode != tc.expected_autonomy:
            errors.append(
                f"{tc.name}: Expected autonomy {tc.expected_autonomy.value}, "
                f"got {result.autonomy_mode.value}"
            )
            failed += 1
            continue

        # Check violations
        actual_violations = sorted([v.rule for v in result.violations])
        expected_violations = sorted(tc.expected_violations)
        if actual_violations != expected_violations:
            errors.append(
                f"{tc.name}: Expected violations {expected_violations}, "
                f"got {actual_violations}"
            )
            failed += 1
            continue

        # Check PII masking for INV-08
        if tc.check_pii_masked:
            redacted = result.redacted_metadata
            if not redacted or "bank_account" not in redacted:
                errors.append(f"{tc.name}: Expected PII fields to be masked in redacted_metadata")
                failed += 1
                continue
            # Verify actual masking (not raw values)
            for key, value in redacted.items():
                if not value.startswith("*"):
                    errors.append(f"{tc.name}: Field {key} not properly masked: {value}")
                    failed += 1
                    continue

        # All checks passed
        print(f"✓ PASS: {tc.name}")
        passed += 1

    print()
    print("=" * 70)
    print(f"RESULTS: {passed}/{len(TEST_CASES)} passed, {failed} failed")
    print("=" * 70)

    if errors:
        print()
        print("FAILURES:")
        for err in errors:
            print(f"  - {err}")

    return passed, len(TEST_CASES), errors


def verify_audit_log_integrity(audit_log_path: str = "eval_audit.jsonl") -> bool:
    """Verify the audit log was written correctly."""
    from app.audit import AuditLogger

    logger = AuditLogger(audit_log_path)
    valid, errors = logger.verify_integrity()

    if valid:
        stats = logger.get_stats()
        print(f"\nAUDIT LOG VERIFICATION: ✓ Valid ({stats['total_records']} records)")
        print(f"  Auto-staged: {stats['auto_staged']}, Escalated: {stats['escalated']}")
    else:
        print(f"\nAUDIT LOG VERIFICATION: ✗ Invalid")
        for err in errors:
            print(f"  - {err}")

    return valid


def main():
    """Main entry point for evaluation runner."""
    print("Starting evaluation...\n")

    # Run evaluation
    passed, total, errors = run_evaluation()

    # Verify audit log
    verify_audit_log_integrity()

    # Print scorecard
    print()
    print("SCORECARD:")
    print(f"  Total Cases:     {total}")
    print(f"  Passed:          {passed}")
    print(f"  Failed:          {total - passed}")
    print(f"  Success Rate:    {passed/total*100:.0f}%")

    if passed == total:
        print("\n🎉 ALL TESTS PASSED!")
        return 0
    else:
        print("\n❌ SOME TESTS FAILED")
        return 1


if __name__ == "__main__":
    sys.exit(main())