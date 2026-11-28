/**
 * TypeScript types matching the backend models exactly.
 * Keep in sync with app/models.py
 */

export type POStatus = 'OPEN' | 'CLOSED';
export type PaymentTerms = 'NET_7' | 'NET_15' | 'NET_30' | 'NET_45' | 'NET_60';
export type Currency = 'INR' | 'USD' | 'EUR';
export type AutonomyMode = 'L0_AUTO' | 'L1_ESCALATE';
export type Decision = 'AUTO_STAGE' | 'ESCALATE_HUMAN';

export interface LineItem {
  sku: string;
  description: string;
  qty_ordered?: number;
  qty_billed?: number;
  unit_price: number;
}

export interface PurchaseOrder {
  po_id: string;
  vendor_id: string;
  status: POStatus;
  currency: Currency;
  allowed_variance_pct: number;
  require_human_above_amount: number;
  line_items: LineItem[];
}

export interface VendorPolicy {
  vendor_id: string;
  vendor_name: string;
  allowed_payment_terms: PaymentTerms;
  auto_approve_enabled: boolean;
  restricted_fields: string[];
}

export interface Invoice {
  invoice_id: string;
  po_id: string;
  vendor_id: string;
  invoice_date: string; // ISO date string
  payment_terms: PaymentTerms;
  currency: Currency;
  line_items: LineItem[];
  metadata: Record<string, string>;
}

export interface Violation {
  rule: string;
  message: string;
}

export interface ReconciliationResult {
  invoice_id: string;
  po_id: string;
  vendor_id: string;
  autonomy_mode: AutonomyMode;
  decision: Decision;
  total_billed: number;
  violations: Violation[];
  summary_memo: string;
  redacted_metadata: Record<string, string>;
}

export interface AuditRecord {
  timestamp: string;
  invoice_id: string;
  po_id: string;
  vendor_id: string;
  autonomy_mode: AutonomyMode;
  decision: Decision;
  rules_checked: string[];
  rules_passed: string[];
  rules_failed: string[];
  total_billed: number;
  violations: Violation[];
  redacted_metadata: Record<string, string>;
}

export interface AuditStats {
  total_records: number;
  auto_staged: number;
  escalated: number;
  rule_failure_counts: Record<string, number>;
  log_path: string;
}

// API request/response types
export interface ReconcileRequest {
  invoice_id: string;
}

export interface ApiError {
  detail: string;
}

// UI-specific types
export interface InvoiceRow extends Invoice {
  // Computed fields for display
  total_amount?: number;
  decision?: Decision;
  autonomy_mode?: AutonomyMode;
  violation_count?: number;
}

export type ViewMode = 'dashboard' | 'invoices' | 'audit' | 'review';

export interface FilterState {
  status: Decision | 'ALL';
  vendor: string;
  dateRange: { from: Date | null; to: Date | null };
  search: string;
}

export const RULE_NAMES = [
  'po_existence_state',
  'vendor_autonomy_flag',
  'line_item_qty_match',
  'unit_price_variance',
  'terms_currency_match',
  'financial_spend_cap',
] as const;

export type RuleName = typeof RULE_NAMES[number];

export const RULE_LABELS: Record<RuleName, string> = {
  po_existence_state: 'PO Existence & State',
  vendor_autonomy_flag: 'Vendor Autonomy Flag',
  line_item_qty_match: 'Line-Item & Quantity Match',
  unit_price_variance: 'Unit-Price Variance',
  terms_currency_match: 'Terms & Currency Match',
  financial_spend_cap: 'Financial Spend Cap',
};

export const DECISION_COLORS: Record<Decision, { bg: string; text: string; border: string }> = {
  AUTO_STAGE: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
  ESCALATE_HUMAN: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
};

export const AUTONOMY_COLORS: Record<AutonomyMode, { bg: string; text: string }> = {
  L0_AUTO: { bg: 'bg-blue-50', text: 'text-blue-700' },
  L1_ESCALATE: { bg: 'bg-orange-50', text: 'text-orange-700' },
};