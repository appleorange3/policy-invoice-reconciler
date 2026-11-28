"""
Guardrails module for PII masking and input validation.

Provides deterministic PII detection and masking before any data
enters logs, prompts, or audit trails.
"""

import re
from typing import Optional
from app.models import Invoice, VendorPolicy


# Regex patterns for common PII types
PII_PATTERNS = [
    # Bank account numbers (9-18 digits)
    (re.compile(r'\b\d{9,18}\b'), "bank_account"),
    # Indian GSTIN (15 chars: 2 digits + 10 PAN + 1 entity + 1 check + 1 default)
    (re.compile(r'\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b'), "tax_id"),
    # Generic tax ID patterns
    (re.compile(r'\b[A-Z]{2,5}\d{8,12}[A-Z]?\b'), "tax_id"),
    # IBAN (15-34 alphanumeric)
    (re.compile(r'\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b'), "iban"),
    # SWIFT/BIC (8 or 11 chars)
    (re.compile(r'\b[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?\b'), "swift_code"),
    # US routing number (9 digits)
    (re.compile(r'\b\d{9}\b'), "routing_number"),
    # Credit card (13-19 digits, spaced or not)
    (re.compile(r'\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b'), "credit_card"),
    # Generic account number (6-12 digits)
    (re.compile(r'\b\d{6,12}\b'), "account_number"),
]


def mask_value(value: str, mask_char: str = "*", visible_chars: int = 4) -> str:
    """
    Mask a value, keeping only the last N characters visible.

    Args:
        value: The value to mask
        mask_char: Character to use for masking
        visible_chars: Number of trailing characters to keep visible

    Returns:
        Masked string like "****1234"
    """
    if len(value) <= visible_chars:
        return mask_char * len(value)
    return mask_char * (len(value) - visible_chars) + value[-visible_chars:]


def detect_and_mask_pii(text: str, restricted_fields: Optional[list[str]] = None) -> tuple[str, dict[str, str]]:
    """
    Detect and mask PII in a text string.

    Args:
        text: Input text that may contain PII
        restricted_fields: List of field names that should be masked

    Returns:
        Tuple of (masked_text, mapping_of_original_to_masked)
    """
    if not text:
        return text, {}

    masked_text = text
    pii_mapping = {}

    # Apply restricted field patterns first (exact field names)
    if restricted_fields:
        for field_name in restricted_fields:
            # This would be used when we know the field name from metadata
            pass

    # Apply generic PII patterns
    for pattern, pii_type in PII_PATTERNS:
        matches = list(pattern.finditer(masked_text))
        for match in reversed(matches):  # Reverse to maintain indices
            original = match.group()
            masked = mask_value(original)
            pii_mapping[original] = masked
            start, end = match.span()
            masked_text = masked_text[:start] + masked + masked_text[end:]

    return masked_text, pii_mapping


def mask_metadata(metadata: dict[str, str], restricted_fields: Optional[list[str]] = None) -> dict[str, str]:
    """
    Mask sensitive fields in invoice metadata.

    Args:
        metadata: Invoice metadata dictionary
        restricted_fields: List of field names that must be redacted

    Returns:
        Dictionary with sensitive values masked
    """
    if not metadata:
        return {}

    restricted = set(restricted_fields or [])
    # Default sensitive field patterns
    sensitive_keys = restricted | {
        "bank_account", "tax_id", "iban", "swift_code",
        "routing_number", "account_number", "credit_card",
        "ssn", "pan", "gstin", "vat_number"
    }

    masked = {}
    for key, value in metadata.items():
        if key.lower() in sensitive_keys or any(s in key.lower() for s in sensitive_keys):
            masked[key] = mask_value(str(value))
        else:
            # Still scan for PII patterns in values
            masked_text, _ = detect_and_mask_pii(str(value))
            masked[key] = masked_text

    return masked


def validate_invoice_structure(invoice: Invoice) -> list[str]:
    """
    Validate invoice structure and return list of validation errors.

    Args:
        invoice: Invoice to validate

    Returns:
        List of error messages (empty if valid)
    """
    errors = []

    if not invoice.invoice_id:
        errors.append("Missing invoice_id")
    elif not re.match(r'^INV-\d{2}$', invoice.invoice_id):
        errors.append(f"Invalid invoice_id format: {invoice.invoice_id}")

    if not invoice.po_id:
        errors.append("Missing po_id")
    elif not re.match(r'^PO-\d{4}$', invoice.po_id):
        errors.append(f"Invalid po_id format: {invoice.po_id}")

    if not invoice.vendor_id:
        errors.append("Missing vendor_id")
    elif not re.match(r'^VEND-[A-Z]+$', invoice.vendor_id):
        errors.append(f"Invalid vendor_id format: {invoice.vendor_id}")

    if not invoice.line_items:
        errors.append("Invoice must have at least one line item")
    else:
        for i, item in enumerate(invoice.line_items):
            if not item.sku:
                errors.append(f"Line item {i}: Missing SKU")
            if item.qty_billed is None or item.qty_billed <= 0:
                errors.append(f"Line item {i} ({item.sku}): Invalid qty_billed")
            if item.unit_price < 0:
                errors.append(f"Line item {i} ({item.sku}): Negative unit_price")

    return errors


def sanitize_for_logging(obj: dict, restricted_fields: Optional[list[str]] = None) -> dict:
    """
    Recursively sanitize a dictionary for safe logging.

    Args:
        obj: Dictionary to sanitize
        restricted_fields: List of field names to mask

    Returns:
        Sanitized dictionary with PII masked
    """
    if isinstance(obj, dict):
        result = {}
        for key, value in obj.items():
            if key.lower() in (restricted_fields or []):
                result[key] = mask_value(str(value))
            elif isinstance(value, str):
                masked_text, _ = detect_and_mask_pii(value, restricted_fields)
                result[key] = masked_text
            elif isinstance(value, dict):
                result[key] = sanitize_for_logging(value, restricted_fields)
            elif isinstance(value, list):
                result[key] = [sanitize_for_logging(v, restricted_fields) if isinstance(v, dict) else v for v in value]
            else:
                result[key] = value
        return result
    return obj