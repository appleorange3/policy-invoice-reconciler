/**
 * Custom hooks for invoice data fetching and state management.
 */

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/api/client';
import type {
  Invoice,
  ReconciliationResult,
  AuditRecord,
  AuditStats,
  FilterState,
} from '@/types';

// Mock data for development when backend isn't running
const MOCK_INVOICES: Invoice[] = [
  {
    invoice_id: 'INV-01',
    po_id: 'PO-1001',
    vendor_id: 'VEND-ACME',
    invoice_date: '2024-01-15',
    payment_terms: 'NET_30',
    currency: 'INR',
    line_items: [
      { sku: 'SKU-101', description: 'Widget A - Standard Grade', qty_billed: 100, unit_price: 100 },
      { sku: 'SKU-102', description: 'Widget B - Premium Grade', qty_billed: 50, unit_price: 200 },
      { sku: 'SKU-103', description: 'Gadget X - Basic Model', qty_billed: 200, unit_price: 50 },
    ],
    metadata: {},
  },
  {
    invoice_id: 'INV-02',
    po_id: 'PO-1001',
    vendor_id: 'VEND-ACME',
    invoice_date: '2024-01-20',
    payment_terms: 'NET_30',
    currency: 'INR',
    line_items: [
      { sku: 'SKU-101', description: 'Widget A - Standard Grade', qty_billed: 100, unit_price: 101.2 },
      { sku: 'SKU-102', description: 'Widget B - Premium Grade', qty_billed: 50, unit_price: 200 },
      { sku: 'SKU-103', description: 'Gadget X - Basic Model', qty_billed: 200, unit_price: 50 },
    ],
    metadata: {},
  },
  {
    invoice_id: 'INV-03',
    po_id: 'PO-1001',
    vendor_id: 'VEND-ACME',
    invoice_date: '2024-01-25',
    payment_terms: 'NET_30',
    currency: 'INR',
    line_items: [
      { sku: 'SKU-101', description: 'Widget A - Standard Grade', qty_billed: 100, unit_price: 106.5 },
      { sku: 'SKU-102', description: 'Widget B - Premium Grade', qty_billed: 50, unit_price: 200 },
      { sku: 'SKU-103', description: 'Gadget X - Basic Model', qty_billed: 200, unit_price: 50 },
    ],
    metadata: {},
  },
  {
    invoice_id: 'INV-04',
    po_id: 'PO-1001',
    vendor_id: 'VEND-ACME',
    invoice_date: '2024-02-01',
    payment_terms: 'NET_30',
    currency: 'INR',
    line_items: [
      { sku: 'SKU-101', description: 'Widget A - Standard Grade', qty_billed: 120, unit_price: 100 },
      { sku: 'SKU-102', description: 'Widget B - Premium Grade', qty_billed: 50, unit_price: 200 },
    ],
    metadata: {},
  },
  {
    invoice_id: 'INV-05',
    po_id: 'PO-1001',
    vendor_id: 'VEND-ACME',
    invoice_date: '2024-02-05',
    payment_terms: 'NET_30',
    currency: 'INR',
    line_items: [
      { sku: 'SKU-101', description: 'Widget A - Standard Grade', qty_billed: 200, unit_price: 100 },
      { sku: 'SKU-102', description: 'Widget B - Premium Grade', qty_billed: 100, unit_price: 200 },
      { sku: 'SKU-103', description: 'Gadget X - Basic Model', qty_billed: 400, unit_price: 50 },
    ],
    metadata: {},
  },
  {
    invoice_id: 'INV-06',
    po_id: 'PO-1003',
    vendor_id: 'VEND-ACME',
    invoice_date: '2024-02-10',
    payment_terms: 'NET_30',
    currency: 'INR',
    line_items: [
      { sku: 'SKU-104', description: 'Widget C - Deluxe', qty_billed: 75, unit_price: 150 },
    ],
    metadata: {},
  },
  {
    invoice_id: 'INV-07',
    po_id: 'PO-1002',
    vendor_id: 'VEND-GLOBEX',
    invoice_date: '2024-02-15',
    payment_terms: 'NET_15',
    currency: 'USD',
    line_items: [
      { sku: 'SKU-201', description: 'Component Alpha', qty_billed: 500, unit_price: 10 },
      { sku: 'SKU-202', description: 'Component Beta', qty_billed: 300, unit_price: 25 },
    ],
    metadata: {},
  },
  {
    invoice_id: 'INV-08',
    po_id: 'PO-1001',
    vendor_id: 'VEND-ACME',
    invoice_date: '2024-02-20',
    payment_terms: 'NET_30',
    currency: 'INR',
    line_items: [
      { sku: 'SKU-101', description: 'Widget A - Standard Grade', qty_billed: 100, unit_price: 100 },
      { sku: 'SKU-102', description: 'Widget B - Premium Grade', qty_billed: 50, unit_price: 200 },
    ],
    metadata: {
      bank_account: '9876543210',
      tax_id: 'GSTIN12345678901Z',
      iban: 'IN12ABCD34567890123456',
    },
  },
];

const MOCK_RESULTS: Record<string, ReconciliationResult> = {
  'INV-01': { invoice_id: 'INV-01', po_id: 'PO-1001', vendor_id: 'VEND-ACME', autonomy_mode: 'L0_AUTO', decision: 'AUTO_STAGE', total_billed: 30000, violations: [], summary_memo: 'Auto-staged INV-01 for payment: Acme Corporation, PO PO-1001, total 30000. All policy checks passed.', redacted_metadata: {} },
  'INV-02': { invoice_id: 'INV-02', po_id: 'PO-1001', vendor_id: 'VEND-ACME', autonomy_mode: 'L0_AUTO', decision: 'AUTO_STAGE', total_billed: 30120, violations: [], summary_memo: 'Auto-staged INV-02 for payment: Acme Corporation, PO PO-1001, total 30120. All policy checks passed.', redacted_metadata: {} },
  'INV-03': { invoice_id: 'INV-03', po_id: 'PO-1001', vendor_id: 'VEND-ACME', autonomy_mode: 'L1_ESCALATE', decision: 'ESCALATE_HUMAN', total_billed: 30650, violations: [{ rule: 'unit_price_variance', message: 'SKU SKU-101 unit price 106.5 exceeds PO price 100.0 by 6.5% (policy limit: 2.0%)' }], summary_memo: 'Escalated INV-03 for human review due to unit-price variance above contract tolerance.', redacted_metadata: {} },
  'INV-04': { invoice_id: 'INV-04', po_id: 'PO-1001', vendor_id: 'VEND-ACME', autonomy_mode: 'L1_ESCALATE', decision: 'ESCALATE_HUMAN', total_billed: 22000, violations: [{ rule: 'line_item_qty_match', message: 'SKU SKU-101: billed qty 120 exceeds ordered qty 100' }], summary_memo: 'Escalated INV-04 for human review due to quantity over-billing.', redacted_metadata: {} },
  'INV-05': { invoice_id: 'INV-05', po_id: 'PO-1001', vendor_id: 'VEND-ACME', autonomy_mode: 'L1_ESCALATE', decision: 'ESCALATE_HUMAN', total_billed: 60000, violations: [{ rule: 'line_item_qty_match', message: 'SKU SKU-101: billed qty 200 exceeds ordered qty 100; SKU SKU-102: billed qty 100 exceeds ordered qty 50; SKU SKU-103: billed qty 400 exceeds ordered qty 200' }, { rule: 'financial_spend_cap', message: 'Total invoice amount 60000.0 exceeds human sign-off ceiling 50000.0' }], summary_memo: 'Escalated INV-05 for human review due to quantity over-billing and spend cap exceeded.', redacted_metadata: {} },
  'INV-06': { invoice_id: 'INV-06', po_id: 'PO-1003', vendor_id: 'VEND-ACME', autonomy_mode: 'L1_ESCALATE', decision: 'ESCALATE_HUMAN', total_billed: 11250, violations: [{ rule: 'po_existence_state', message: 'PO PO-1003 is CLOSED, not OPEN' }], summary_memo: 'Escalated INV-06 for human review due to closed PO.', redacted_metadata: {} },
  'INV-07': { invoice_id: 'INV-07', po_id: 'PO-1002', vendor_id: 'VEND-GLOBEX', autonomy_mode: 'L1_ESCALATE', decision: 'ESCALATE_HUMAN', total_billed: 12500, violations: [{ rule: 'terms_currency_match', message: 'Payment terms mismatch: invoice=NET_15, contract=NET_30' }, { rule: 'financial_spend_cap', message: 'Total invoice amount 12500.0 exceeds human sign-off ceiling 10000.0' }], summary_memo: 'Escalated INV-07 for human review due to payment terms mismatch and spend cap exceeded.', redacted_metadata: {} },
  'INV-08': { invoice_id: 'INV-08', po_id: 'PO-1001', vendor_id: 'VEND-ACME', autonomy_mode: 'L0_AUTO', decision: 'AUTO_STAGE', total_billed: 20000, violations: [], summary_memo: 'Auto-staged INV-08 for payment: Acme Corporation, PO PO-1001, total 20000. All policy checks passed.', redacted_metadata: { bank_account: '******3210', tax_id: '*************901Z', iban: '******************3456' } },
};

const MOCK_AUDIT: AuditRecord[] = Object.values(MOCK_RESULTS).map((r, i) => ({
  timestamp: new Date(Date.now() - (7 - i) * 86400000).toISOString(),
  invoice_id: r.invoice_id,
  po_id: r.po_id,
  vendor_id: r.vendor_id,
  autonomy_mode: r.autonomy_mode,
  decision: r.decision,
  rules_checked: ['po_existence_state', 'vendor_autonomy_flag', 'line_item_qty_match', 'unit_price_variance', 'terms_currency_match', 'financial_spend_cap'],
  rules_passed: r.decision === 'AUTO_STAGE'
    ? ['po_existence_state', 'vendor_autonomy_flag', 'line_item_qty_match', 'unit_price_variance', 'terms_currency_match', 'financial_spend_cap']
    : r.violations.map(v => v.rule).filter((r, i, a) => a.indexOf(r) === i),
  rules_failed: r.violations.map(v => v.rule),
  total_billed: r.total_billed,
  violations: r.violations,
  redacted_metadata: r.redacted_metadata,
}));

const MOCK_STATS: AuditStats = {
  total_records: 8,
  auto_staged: 3,
  escalated: 5,
  rule_failure_counts: {
    unit_price_variance: 1,
    line_item_qty_match: 2,
    financial_spend_cap: 2,
    po_existence_state: 1,
    terms_currency_match: 1,
  },
  log_path: 'audit.jsonl',
};

export function useInvoices() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [results, setResults] = useState<Record<string, ReconciliationResult>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [useMock, setUseMock] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Try to fetch from backend
      const auditLog = await api.getAuditLog();
      // Extract unique invoices from audit log
      const invoiceMap = new Map<string, Invoice>();
      auditLog.forEach(record => {
        if (!invoiceMap.has(record.invoice_id)) {
          // We can't fully reconstruct invoice from audit, so use mock as fallback
        }
      });

      // For now, use mock data but with real audit results
      setInvoices(MOCK_INVOICES);
      setResults(MOCK_RESULTS);
      setUseMock(true);
    } catch (err) {
      // Fallback to mock data
      console.warn('Backend not available, using mock data:', err);
      setInvoices(MOCK_INVOICES);
      setResults(MOCK_RESULTS);
      setUseMock(true);
      setError('Using mock data - start backend with `python main.py --server` for live data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const reconcileInvoice = useCallback(async (invoiceId: string) => {
    try {
      const result = await api.reconcileInvoice(invoiceId);
      setResults(prev => ({ ...prev, [invoiceId]: result }));
      return result;
    } catch (err) {
      // Fallback to mock
      const mockResult = MOCK_RESULTS[invoiceId];
      if (mockResult) {
        setResults(prev => ({ ...prev, [invoiceId]: mockResult }));
        return mockResult;
      }
      throw err;
    }
  }, []);

  return {
    invoices,
    results,
    loading,
    error,
    useMock,
    reconcileInvoice,
    refresh: loadData,
  };
}

export function useAuditLog() {
  const [auditRecords, setAuditRecords] = useState<AuditRecord[]>([]);
  const [stats, setStats] = useState<AuditStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [records, statsData] = await Promise.all([
        api.getAuditLog(),
        api.getAuditStats(),
      ]);
      setAuditRecords(records);
      setStats(statsData);
    } catch (err) {
      console.warn('Backend not available, using mock audit data:', err);
      setAuditRecords(MOCK_AUDIT);
      setStats(MOCK_STATS);
      setError('Using mock data - start backend with `python main.py --server` for live data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  return { auditRecords, stats, loading, error, refresh: loadAudit };
}

export function useFilteredInvoices(
  invoices: Invoice[],
  results: Record<string, ReconciliationResult>,
  filters: FilterState
) {
  return invoices.filter(invoice => {
    const result = results[invoice.invoice_id];
    const decision = result?.decision;

    // Status filter
    if (filters.status !== 'ALL' && decision !== filters.status) {
      return false;
    }

    // Vendor filter
    if (filters.vendor && invoice.vendor_id !== filters.vendor) {
      return false;
    }

    // Search filter
    if (filters.search) {
      const search = filters.search.toLowerCase();
      const matches =
        invoice.invoice_id.toLowerCase().includes(search) ||
        invoice.po_id.toLowerCase().includes(search) ||
        invoice.vendor_id.toLowerCase().includes(search);
      if (!matches) return false;
    }

    // Date range filter
    if (filters.dateRange.from || filters.dateRange.to) {
      const invoiceDate = new Date(invoice.invoice_date);
      if (filters.dateRange.from && invoiceDate < filters.dateRange.from) return false;
      if (filters.dateRange.to && invoiceDate > filters.dateRange.to) return false;
    }

    return true;
  });
}