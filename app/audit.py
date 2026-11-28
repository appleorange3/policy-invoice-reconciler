"""
Append-only JSONL audit trail writer.

Ensures immutable audit records with masked sensitive data.
"""

import os
import json
from typing import Optional
from app.models import AuditRecord


class AuditLogger:
    """
    Append-only JSONL audit logger.

    Each audit record is written as a single JSON line.
    File is opened in append mode to ensure immutability.
    """

    def __init__(self, log_path: str = "audit.jsonl"):
        """
        Initialize the audit logger.

        Args:
            log_path: Path to the JSONL audit log file
        """
        self.log_path = log_path
        self._ensure_log_directory()

    def _ensure_log_directory(self):
        """Ensure the log directory exists."""
        directory = os.path.dirname(self.log_path)
        if directory and not os.path.exists(directory):
            os.makedirs(directory, exist_ok=True)

    def write(self, audit_record: AuditRecord) -> None:
        """
        Write an audit record to the JSONL log.

        Args:
            audit_record: The audit record to write
        """
        jsonl_line = audit_record.to_jsonl()

        with open(self.log_path, "a", encoding="utf-8") as f:
            f.write(jsonl_line + "\n")

    def read_all(self) -> list[AuditRecord]:
        """
        Read all audit records from the log.

        Returns:
            List of AuditRecord objects
        """
        records = []
        if not os.path.exists(self.log_path):
            return records

        with open(self.log_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line:
                    try:
                        data = json.loads(line)
                        records.append(AuditRecord.from_dict(data))
                    except json.JSONDecodeError:
                        continue

        return records

    def read_by_invoice(self, invoice_id: str) -> list[AuditRecord]:
        """
        Read audit records for a specific invoice.

        Args:
            invoice_id: Invoice ID to filter by

        Returns:
            List of matching AuditRecord objects
        """
        all_records = self.read_all()
        return [r for r in all_records if r.invoice_id == invoice_id]

    def get_stats(self) -> dict:
        """
        Get statistics about the audit log.

        Returns:
            Dictionary with log statistics
        """
        records = self.read_all()
        if not records:
            return {"total_records": 0}

        auto_staged = sum(1 for r in records if r.decision.value == "AUTO_STAGE")
        escalated = sum(1 for r in records if r.decision.value == "ESCALATE_HUMAN")

        rule_failures = {}
        for r in records:
            for failed_rule in r.rules_failed:
                rule_failures[failed_rule] = rule_failures.get(failed_rule, 0) + 1

        return {
            "total_records": len(records),
            "auto_staged": auto_staged,
            "escalated": escalated,
            "rule_failure_counts": rule_failures,
            "log_path": self.log_path
        }

    def clear(self) -> None:
        """Clear the audit log (for testing)."""
        try:
            if os.path.exists(self.log_path):
                os.remove(self.log_path)
        except PermissionError:
            pass  # Ignore permission errors in restricted environments

    def verify_integrity(self) -> tuple[bool, list[str]]:
        """
        Verify audit log integrity - check all lines are valid JSON.

        Returns:
            Tuple of (is_valid, list_of_errors)
        """
        errors = []
        if not os.path.exists(self.log_path):
            return True, errors

        with open(self.log_path, "r", encoding="utf-8") as f:
            for line_num, line in enumerate(f, 1):
                line = line.strip()
                if not line:
                    continue
                try:
                    json.loads(line)
                except json.JSONDecodeError as e:
                    errors.append(f"Line {line_num}: {e}")

        return len(errors) == 0, errors