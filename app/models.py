"""
Data models for the Policy-Bound Vendor Invoice Reconciler.

Uses Python standard library (dataclasses, typing, enum) for zero external dependencies.
Provides validation and serialization similar to Pydantic but with stdlib only.
"""

from dataclasses import dataclass, field, asdict
from typing import Optional
from enum import Enum
from datetime import date, datetime
import json
import re


class POStatus(str, Enum):
    """Purchase Order status."""
    OPEN = "OPEN"
    CLOSED = "CLOSED"


class PaymentTerms(str, Enum):
    """Standard payment terms."""
    NET_7 = "NET_7"
    NET_15 = "NET_15"
    NET_30 = "NET_30"
    NET_45 = "NET_45"
    NET_60 = "NET_60"


class Currency(str, Enum):
    """Supported currencies."""
    INR = "INR"
    USD = "USD"
    EUR = "EUR"


class AutonomyMode(str, Enum):
    """Agent autonomy level."""
    L0_AUTO = "L0_AUTO"
    L1_ESCALATE = "L1_ESCALATE"


class Decision(str, Enum):
    """Final decision on invoice."""
    AUTO_STAGE = "AUTO_STAGE"
    ESCALATE_HUMAN = "ESCALATE_HUMAN"


@dataclass
class LineItem:
    """A single line item on a PO or Invoice."""
    sku: str
    description: str
    qty_ordered: Optional[int] = None
    qty_billed: Optional[int] = None
    unit_price: float = 0.0

    def __post_init__(self):
        self.unit_price = round(float(self.unit_price), 2)
        if self.qty_ordered is not None:
            self.qty_ordered = max(0, int(self.qty_ordered))
        if self.qty_billed is not None:
            self.qty_billed = max(0, int(self.qty_billed))

    def to_dict(self) -> dict:
        return {
            "sku": self.sku,
            "description": self.description,
            "qty_ordered": self.qty_ordered,
            "qty_billed": self.qty_billed,
            "unit_price": self.unit_price
        }

    @classmethod
    def from_dict(cls, data: dict) -> "LineItem":
        return cls(
            sku=data["sku"],
            description=data.get("description", ""),
            qty_ordered=data.get("qty_ordered"),
            qty_billed=data.get("qty_billed"),
            unit_price=data["unit_price"]
        )


@dataclass
class PurchaseOrder:
    """Purchase Order - approved internal order placed with a supplier."""
    po_id: str
    vendor_id: str
    status: POStatus
    currency: Currency
    allowed_variance_pct: float
    require_human_above_amount: float
    line_items: list[LineItem]

    def __post_init__(self):
        self.allowed_variance_pct = round(float(self.allowed_variance_pct), 2)
        self.require_human_above_amount = round(float(self.require_human_above_amount), 2)
        if isinstance(self.status, str):
            self.status = POStatus(self.status)
        if isinstance(self.currency, str):
            self.currency = Currency(self.currency)
        self.line_items = [LineItem.from_dict(li) if isinstance(li, dict) else li for li in self.line_items]

    def to_dict(self) -> dict:
        return {
            "po_id": self.po_id,
            "vendor_id": self.vendor_id,
            "status": self.status.value,
            "currency": self.currency.value,
            "allowed_variance_pct": self.allowed_variance_pct,
            "require_human_above_amount": self.require_human_above_amount,
            "line_items": [li.to_dict() for li in self.line_items]
        }

    @classmethod
    def from_dict(cls, data: dict) -> "PurchaseOrder":
        return cls(
            po_id=data["po_id"],
            vendor_id=data["vendor_id"],
            status=data["status"],
            currency=data["currency"],
            allowed_variance_pct=data["allowed_variance_pct"],
            require_human_above_amount=data["require_human_above_amount"],
            line_items=data["line_items"]
        )

    def get_line_item(self, sku: str) -> Optional[LineItem]:
        """Find a line item by SKU."""
        for li in self.line_items:
            if li.sku == sku:
                return li
        return None


@dataclass
class VendorPolicy:
    """Vendor-specific contract rules and privacy constraints."""
    vendor_id: str
    vendor_name: str
    allowed_payment_terms: PaymentTerms
    auto_approve_enabled: bool
    restricted_fields: list[str] = field(default_factory=list)

    def __post_init__(self):
        if isinstance(self.allowed_payment_terms, str):
            self.allowed_payment_terms = PaymentTerms(self.allowed_payment_terms)

    def to_dict(self) -> dict:
        return {
            "vendor_id": self.vendor_id,
            "vendor_name": self.vendor_name,
            "allowed_payment_terms": self.allowed_payment_terms.value,
            "auto_approve_enabled": self.auto_approve_enabled,
            "restricted_fields": self.restricted_fields
        }

    @classmethod
    def from_dict(cls, data: dict) -> "VendorPolicy":
        return cls(
            vendor_id=data["vendor_id"],
            vendor_name=data["vendor_name"],
            allowed_payment_terms=data["allowed_payment_terms"],
            auto_approve_enabled=data["auto_approve_enabled"],
            restricted_fields=data.get("restricted_fields", [])
        )


@dataclass
class Invoice:
    """Incoming invoice submitted by vendor for verification."""
    invoice_id: str
    po_id: str
    vendor_id: str
    invoice_date: date
    payment_terms: PaymentTerms
    currency: Currency
    line_items: list[LineItem]
    metadata: dict[str, str] = field(default_factory=dict)

    def __post_init__(self):
        if isinstance(self.invoice_date, str):
            self.invoice_date = date.fromisoformat(self.invoice_date)
        if isinstance(self.payment_terms, str):
            self.payment_terms = PaymentTerms(self.payment_terms)
        if isinstance(self.currency, str):
            self.currency = Currency(self.currency)
        self.line_items = [LineItem.from_dict(li) if isinstance(li, dict) else li for li in self.line_items]

    def to_dict(self) -> dict:
        return {
            "invoice_id": self.invoice_id,
            "po_id": self.po_id,
            "vendor_id": self.vendor_id,
            "invoice_date": self.invoice_date.isoformat(),
            "payment_terms": self.payment_terms.value,
            "currency": self.currency.value,
            "line_items": [li.to_dict() for li in self.line_items],
            "metadata": self.metadata
        }

    @classmethod
    def from_dict(cls, data: dict) -> "Invoice":
        return cls(
            invoice_id=data["invoice_id"],
            po_id=data["po_id"],
            vendor_id=data["vendor_id"],
            invoice_date=data["invoice_date"],
            payment_terms=data["payment_terms"],
            currency=data["currency"],
            line_items=data["line_items"],
            metadata=data.get("metadata", {})
        )

    def total_amount(self) -> float:
        """Calculate total billed amount."""
        total = sum(li.qty_billed * li.unit_price for li in self.line_items if li.qty_billed is not None)
        return round(total, 2)


@dataclass
class Violation:
    """A single policy violation found during reconciliation."""
    rule: str
    message: str

    def to_dict(self) -> dict:
        return {"rule": self.rule, "message": self.message}

    @classmethod
    def from_dict(cls, data: dict) -> "Violation":
        return cls(rule=data["rule"], message=data["message"])


@dataclass
class ReconciliationResult:
    """Result of reconciling an invoice against PO and policy."""
    invoice_id: str
    po_id: str
    vendor_id: str
    autonomy_mode: AutonomyMode
    decision: Decision
    total_billed: float
    violations: list[Violation] = field(default_factory=list)
    summary_memo: str = ""
    redacted_metadata: dict[str, str] = field(default_factory=dict)

    def __post_init__(self):
        self.total_billed = round(float(self.total_billed), 2)
        if isinstance(self.autonomy_mode, str):
            self.autonomy_mode = AutonomyMode(self.autonomy_mode)
        if isinstance(self.decision, str):
            self.decision = Decision(self.decision)
        self.violations = [Violation.from_dict(v) if isinstance(v, dict) else v for v in self.violations]

    def to_dict(self) -> dict:
        return {
            "invoice_id": self.invoice_id,
            "po_id": self.po_id,
            "vendor_id": self.vendor_id,
            "autonomy_mode": self.autonomy_mode.value,
            "decision": self.decision.value,
            "total_billed": self.total_billed,
            "violations": [v.to_dict() for v in self.violations],
            "summary_memo": self.summary_memo,
            "redacted_metadata": self.redacted_metadata
        }

    @classmethod
    def from_dict(cls, data: dict) -> "ReconciliationResult":
        return cls(
            invoice_id=data["invoice_id"],
            po_id=data["po_id"],
            vendor_id=data["vendor_id"],
            autonomy_mode=data["autonomy_mode"],
            decision=data["decision"],
            total_billed=data["total_billed"],
            violations=data.get("violations", []),
            summary_memo=data.get("summary_memo", ""),
            redacted_metadata=data.get("redacted_metadata", {})
        )


@dataclass
class AuditRecord:
    """Immutable audit log entry for a processed invoice."""
    timestamp: str
    invoice_id: str
    po_id: str
    vendor_id: str
    autonomy_mode: AutonomyMode
    decision: Decision
    rules_checked: list[str]
    rules_passed: list[str]
    rules_failed: list[str]
    total_billed: float
    violations: list[Violation]
    redacted_metadata: dict[str, str] = field(default_factory=dict)

    def __post_init__(self):
        self.total_billed = round(float(self.total_billed), 2)
        if isinstance(self.autonomy_mode, str):
            self.autonomy_mode = AutonomyMode(self.autonomy_mode)
        if isinstance(self.decision, str):
            self.decision = Decision(self.decision)
        self.violations = [Violation.from_dict(v) if isinstance(v, dict) else v for v in self.violations]

    def to_dict(self) -> dict:
        return {
            "timestamp": self.timestamp,
            "invoice_id": self.invoice_id,
            "po_id": self.po_id,
            "vendor_id": self.vendor_id,
            "autonomy_mode": self.autonomy_mode.value,
            "decision": self.decision.value,
            "rules_checked": self.rules_checked,
            "rules_passed": self.rules_passed,
            "rules_failed": self.rules_failed,
            "total_billed": self.total_billed,
            "violations": [v.to_dict() for v in self.violations],
            "redacted_metadata": self.redacted_metadata
        }

    def to_jsonl(self) -> str:
        """Serialize as JSONL line."""
        return json.dumps(self.to_dict(), separators=(',', ':'))

    @classmethod
    def from_dict(cls, data: dict) -> "AuditRecord":
        return cls(
            timestamp=data["timestamp"],
            invoice_id=data["invoice_id"],
            po_id=data["po_id"],
            vendor_id=data["vendor_id"],
            autonomy_mode=data["autonomy_mode"],
            decision=data["decision"],
            rules_checked=data["rules_checked"],
            rules_passed=data["rules_passed"],
            rules_failed=data["rules_failed"],
            total_billed=data["total_billed"],
            violations=data["violations"],
            redacted_metadata=data.get("redacted_metadata", {})
        )


# Validation helpers
def validate_sku_format(sku: str) -> bool:
    """Validate SKU format (alphanumeric with hyphens)."""
    return bool(re.match(r'^[A-Z0-9-]+$', sku))


def validate_po_id_format(po_id: str) -> bool:
    """Validate PO ID format (PO-####)."""
    return bool(re.match(r'^PO-\d{4}$', po_id))


def validate_invoice_id_format(invoice_id: str) -> bool:
    """Validate Invoice ID format (INV-##)."""
    return bool(re.match(r'^INV-\d{2}$', invoice_id))


def validate_vendor_id_format(vendor_id: str) -> bool:
    """Validate Vendor ID format (VEND-XXXX)."""
    return bool(re.match(r'^VEND-[A-Z]+$', vendor_id))