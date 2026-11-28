"""
Reconciliation engine - deterministic line-item comparison and policy gate logic.

All arithmetic is exact Python code - never guessed by an LLM.
Implements the 6 policy rules from the blueprint.
"""

from dataclasses import dataclass
from typing import Optional
from app.models import (
    PurchaseOrder, VendorPolicy, Invoice, LineItem,
    Violation, ReconciliationResult, Decision, AutonomyMode
)
from app.guardrails import mask_metadata


@dataclass
class RuleResult:
    """Result of a single rule check."""
    rule_name: str
    passed: bool
    message: str = ""
    details: dict = None

    def to_violation(self) -> Violation:
        """Convert failed rule to violation."""
        return Violation(rule=self.rule_name, message=self.message)


class Reconciler:
    """
    Deterministic invoice reconciliation against PO and vendor policy.

    Implements 6 policy rules:
    1. PO Existence & State
    2. Vendor Autonomy Flag
    3. Line-Item & Qty Match
    4. Unit-Price Variance
    5. Terms & Currency Match
    6. Financial Spend Cap
    """

    RULE_NAMES = [
        "po_existence_state",
        "vendor_autonomy_flag",
        "line_item_qty_match",
        "unit_price_variance",
        "terms_currency_match",
        "financial_spend_cap"
    ]

    def __init__(self, purchase_orders: dict[str, PurchaseOrder], vendor_policies: dict[str, VendorPolicy]):
        self.purchase_orders = purchase_orders
        self.vendor_policies = vendor_policies

    def reconcile(self, invoice: Invoice) -> ReconciliationResult:
        """
        Run full reconciliation on an invoice.

        Returns a ReconciliationResult with decision, violations, and summary.
        """
        violations = []
        rules_checked = []
        rules_passed = []
        rules_failed = []

        # Get PO and Policy
        po = self.purchase_orders.get(invoice.po_id)
        policy = self.vendor_policies.get(invoice.vendor_id)

        # Rule 1: PO Existence & State
        result = self._check_po_existence_state(invoice, po)
        rules_checked.append(result.rule_name)
        if result.passed:
            rules_passed.append(result.rule_name)
        else:
            rules_failed.append(result.rule_name)
            violations.append(result.to_violation())

        # Rule 2: Vendor Autonomy Flag
        result = self._check_vendor_autonomy_flag(invoice, policy)
        rules_checked.append(result.rule_name)
        if result.passed:
            rules_passed.append(result.rule_name)
        else:
            rules_failed.append(result.rule_name)
            violations.append(result.to_violation())

        # Rule 3: Line-Item & Qty Match
        result = self._check_line_item_qty_match(invoice, po)
        rules_checked.append(result.rule_name)
        if result.passed:
            rules_passed.append(result.rule_name)
        else:
            rules_failed.append(result.rule_name)
            violations.append(result.to_violation())

        # Rule 4: Unit-Price Variance
        result = self._check_unit_price_variance(invoice, po)
        rules_checked.append(result.rule_name)
        if result.passed:
            rules_passed.append(result.rule_name)
        else:
            rules_failed.append(result.rule_name)
            violations.append(result.to_violation())

        # Rule 5: Terms & Currency Match
        result = self._check_terms_currency_match(invoice, po, policy)
        rules_checked.append(result.rule_name)
        if result.passed:
            rules_passed.append(result.rule_name)
        else:
            rules_failed.append(result.rule_name)
            violations.append(result.to_violation())

        # Rule 6: Financial Spend Cap
        result = self._check_financial_spend_cap(invoice, po)
        rules_checked.append(result.rule_name)
        if result.passed:
            rules_passed.append(result.rule_name)
        else:
            rules_failed.append(result.rule_name)
            violations.append(result.to_violation())

        # Determine autonomy mode and decision
        autonomy_mode = AutonomyMode.L0_AUTO if len(rules_failed) == 0 else AutonomyMode.L1_ESCALATE
        decision = Decision.AUTO_STAGE if len(rules_failed) == 0 else Decision.ESCALATE_HUMAN

        # Generate summary memo
        summary_memo = self._generate_summary_memo(invoice, decision, violations, po, policy)

        # Mask metadata
        restricted_fields = policy.restricted_fields if policy else []
        redacted_metadata = mask_metadata(invoice.metadata, restricted_fields)

        return ReconciliationResult(
            invoice_id=invoice.invoice_id,
            po_id=invoice.po_id,
            vendor_id=invoice.vendor_id,
            autonomy_mode=autonomy_mode,
            decision=decision,
            total_billed=invoice.total_amount(),
            violations=violations,
            summary_memo=summary_memo,
            redacted_metadata=redacted_metadata
        )

    def _check_po_existence_state(self, invoice: Invoice, po: Optional[PurchaseOrder]) -> RuleResult:
        """Rule 1: PO must exist, belong to vendor, and be OPEN."""
        if po is None:
            return RuleResult(
                rule_name="po_existence_state",
                passed=False,
                message=f"PO {invoice.po_id} not found in system"
            )

        if po.vendor_id != invoice.vendor_id:
            return RuleResult(
                rule_name="po_existence_state",
                passed=False,
                message=f"PO {invoice.po_id} belongs to vendor {po.vendor_id}, not {invoice.vendor_id}"
            )

        if po.status.value != "OPEN":
            return RuleResult(
                rule_name="po_existence_state",
                passed=False,
                message=f"PO {invoice.po_id} is {po.status.value}, not OPEN"
            )

        return RuleResult(
            rule_name="po_existence_state",
            passed=True,
            message="PO exists, belongs to vendor, and is OPEN"
        )

    def _check_vendor_autonomy_flag(self, invoice: Invoice, policy: Optional[VendorPolicy]) -> RuleResult:
        """Rule 2: Vendor must have auto_approve_enabled = true."""
        if policy is None:
            return RuleResult(
                rule_name="vendor_autonomy_flag",
                passed=False,
                message=f"No vendor policy found for {invoice.vendor_id}"
            )

        if not policy.auto_approve_enabled:
            return RuleResult(
                rule_name="vendor_autonomy_flag",
                passed=False,
                message=f"Vendor {policy.vendor_name} ({invoice.vendor_id}) has auto_approve_enabled=false"
            )

        return RuleResult(
            rule_name="vendor_autonomy_flag",
            passed=True,
            message=f"Vendor {policy.vendor_name} allows auto-approval"
        )

    def _check_line_item_qty_match(self, invoice: Invoice, po: Optional[PurchaseOrder]) -> RuleResult:
        """Rule 3: Every billed SKU must exist on PO and qty_billed <= qty_ordered."""
        if po is None:
            return RuleResult(
                rule_name="line_item_qty_match",
                passed=False,
                message="Cannot check line items: PO not found"
            )

        po_skus = {li.sku: li for li in po.line_items}
        errors = []

        for inv_item in invoice.line_items:
            po_item = po_skus.get(inv_item.sku)
            if po_item is None:
                errors.append(f"Unknown SKU on invoice: {inv_item.sku}")
            elif inv_item.qty_billed is not None and po_item.qty_ordered is not None:
                if inv_item.qty_billed > po_item.qty_ordered:
                    errors.append(
                        f"SKU {inv_item.sku}: billed qty {inv_item.qty_billed} "
                        f"exceeds ordered qty {po_item.qty_ordered}"
                    )

        if errors:
            return RuleResult(
                rule_name="line_item_qty_match",
                passed=False,
                message="; ".join(errors)
            )

        return RuleResult(
            rule_name="line_item_qty_match",
            passed=True,
            message="All billed SKUs exist on PO and quantities are within ordered limits"
        )

    def _check_unit_price_variance(self, invoice: Invoice, po: Optional[PurchaseOrder]) -> RuleResult:
        """Rule 4: Unit price variance must be within PO's allowed_variance_pct."""
        if po is None:
            return RuleResult(
                rule_name="unit_price_variance",
                passed=False,
                message="Cannot check price variance: PO not found"
            )

        po_skus = {li.sku: li for li in po.line_items}
        allowed_pct = po.allowed_variance_pct
        errors = []

        for inv_item in invoice.line_items:
            po_item = po_skus.get(inv_item.sku)
            if po_item is None:
                continue  # Already caught by Rule 3

            po_price = po_item.unit_price
            billed_price = inv_item.unit_price

            if po_price == 0:
                if billed_price > 0:
                    errors.append(f"SKU {inv_item.sku}: PO price is 0 but billed {billed_price}")
                continue

            # Calculate variance percentage: ((billed - po) / po) * 100
            variance_pct = ((billed_price - po_price) / po_price) * 100
            variance_pct = round(variance_pct, 2)

            if variance_pct > allowed_pct:
                errors.append(
                    f"SKU {inv_item.sku} unit price {billed_price} exceeds PO price {po_price} "
                    f"by {variance_pct}% (policy limit: {allowed_pct}%)"
                )

        if errors:
            return RuleResult(
                rule_name="unit_price_variance",
                passed=False,
                message="; ".join(errors)
            )

        return RuleResult(
            rule_name="unit_price_variance",
            passed=True,
            message=f"All unit prices within {allowed_pct}% tolerance"
        )

    def _check_terms_currency_match(self, invoice: Invoice, po: Optional[PurchaseOrder],
                                     policy: Optional[VendorPolicy]) -> RuleResult:
        """Rule 5: Currency must match PO and payment terms must match vendor contract."""
        errors = []

        if po is None:
            return RuleResult(
                rule_name="terms_currency_match",
                passed=False,
                message="Cannot check terms/currency: PO not found"
            )

        # Check currency match
        if invoice.currency != po.currency:
            errors.append(
                f"Currency mismatch: invoice={invoice.currency.value}, PO={po.currency.value}"
            )

        # Check payment terms match vendor policy
        if policy is not None:
            if invoice.payment_terms != policy.allowed_payment_terms:
                errors.append(
                    f"Payment terms mismatch: invoice={invoice.payment_terms.value}, "
                    f"contract={policy.allowed_payment_terms.value}"
                )

        if errors:
            return RuleResult(
                rule_name="terms_currency_match",
                passed=False,
                message="; ".join(errors)
            )

        return RuleResult(
            rule_name="terms_currency_match",
            passed=True,
            message="Currency and payment terms match contract"
        )

    def _check_financial_spend_cap(self, invoice: Invoice, po: Optional[PurchaseOrder]) -> RuleResult:
        """Rule 6: Total invoice amount must not exceed require_human_above_amount."""
        if po is None:
            return RuleResult(
                rule_name="financial_spend_cap",
                passed=False,
                message="Cannot check spend cap: PO not found"
            )

        total_billed = invoice.total_amount()
        cap = po.require_human_above_amount

        if total_billed > cap:
            return RuleResult(
                rule_name="financial_spend_cap",
                passed=False,
                message=f"Total invoice amount {total_billed} exceeds human sign-off ceiling {cap}"
            )

        return RuleResult(
            rule_name="financial_spend_cap",
            passed=True,
            message=f"Total amount {total_billed} within spend cap {cap}"
        )

    def _generate_summary_memo(self, invoice: Invoice, decision: Decision,
                                violations: list[Violation], po: Optional[PurchaseOrder],
                                policy: Optional[VendorPolicy]) -> str:
        """Generate human-readable summary memo."""
        vendor_name = policy.vendor_name if policy else invoice.vendor_id
        po_id = invoice.po_id
        total = invoice.total_amount()

        if decision == Decision.AUTO_STAGE:
            return f"Auto-staged INV-{invoice.invoice_id} for payment: {vendor_name}, PO {po_id}, total {total}. All policy checks passed."
        else:
            violation_msgs = [v.message for v in violations]
            return f"Escalated INV-{invoice.invoice_id} for human review: {vendor_name}, PO {po_id}, total {total}. Violations: {'; '.join(violation_msgs)}"


def create_reconciler_from_fixtures(fixtures_path: str) -> Reconciler:
    """Factory function to create reconciler from fixtures.json."""
    import json
    from app.models import PurchaseOrder, VendorPolicy

    with open(fixtures_path) as f:
        data = json.load(f)

    purchase_orders = {}
    for po_data in data["purchase_orders"]:
        po = PurchaseOrder.from_dict(po_data)
        purchase_orders[po.po_id] = po

    vendor_policies = {}
    for vp_data in data["vendor_policies"]:
        vp = VendorPolicy.from_dict(vp_data)
        vendor_policies[vp.vendor_id] = vp

    return Reconciler(purchase_orders, vendor_policies)