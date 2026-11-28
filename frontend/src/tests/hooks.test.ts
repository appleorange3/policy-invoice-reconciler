/**
 * Tests for custom hooks.
 */

import { renderHook } from '@testing-library/react';
import { useFilteredInvoices } from '@/hooks/useInvoices';
import type { Invoice, ReconciliationResult, FilterState } from '@/types';

// Test data
const mockInvoices: Invoice[] = [
  {
    invoice_id: 'INV-01',
    po_id: 'PO-1001',
    vendor_id: 'VEND-ACME',
    invoice_date: '2024-01-15',
    payment_terms: 'NET_30',
    currency: 'INR',
    line_items: [{ sku: 'SKU-101', description: 'Widget', qty_billed: 100, unit_price: 100 }],
    metadata: {},
  },
  {
    invoice_id: 'INV-02',
    po_id: 'PO-1001',
    vendor_id: 'VEND-GLOBEX',
    invoice_date: '2024-01-20',
    payment_terms: 'NET_30',
    currency: 'USD',
    line_items: [{ sku: 'SKU-201', description: 'Component', qty_billed: 50, unit_price: 200 }],
    metadata: {},
  },
  {
    invoice_id: 'INV-03',
    po_id: 'PO-1002',
    vendor_id: 'VEND-ACME',
    invoice_date: '2024-01-25',
    payment_terms: 'NET_15',
    currency: 'INR',
    line_items: [{ sku: 'SKU-102', description: 'Gadget', qty_billed: 75, unit_price: 150 }],
    metadata: {},
  },
];

const mockResults: Record<string, ReconciliationResult> = {
  'INV-01': {
    invoice_id: 'INV-01', po_id: 'PO-1001', vendor_id: 'VEND-ACME',
    autonomy_mode: 'L0_AUTO', decision: 'AUTO_STAGE', total_billed: 10000,
    violations: [], summary_memo: 'OK', redacted_metadata: {}
  },
  'INV-02': {
    invoice_id: 'INV-02', po_id: 'PO-1001', vendor_id: 'VEND-GLOBEX',
    autonomy_mode: 'L1_ESCALATE', decision: 'ESCALATE_HUMAN', total_billed: 10000,
    violations: [{ rule: 'unit_price_variance', message: 'Price variance' }],
    summary_memo: 'Escalated', redacted_metadata: {}
  },
  'INV-03': {
    invoice_id: 'INV-03', po_id: 'PO-1002', vendor_id: 'VEND-ACME',
    autonomy_mode: 'L1_ESCALATE', decision: 'ESCALATE_HUMAN', total_billed: 11250,
    violations: [{ rule: 'po_existence_state', message: 'PO closed' }],
    summary_memo: 'Escalated', redacted_metadata: {}
  },
};

describe('useFilteredInvoices', () => {
  const defaultFilters: FilterState = {
    status: 'ALL',
    vendor: '',
    dateRange: { from: null, to: null },
    search: '',
  };

  it('returns all invoices when no filters applied', () => {
    const { result } = renderHook(() =>
      useFilteredInvoices(mockInvoices, mockResults, defaultFilters)
    );

    expect(result.current).toHaveLength(3);
  });

  it('filters by decision status', () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useFilteredInvoices(mockInvoices, mockResults, filters),
      { initialProps: { filters: defaultFilters } }
    );

    // Filter for AUTO_STAGE only
    rerender({
      filters: { ...defaultFilters, status: 'AUTO_STAGE' }
    });

    expect(result.current).toHaveLength(1);
    expect(result.current[0].invoice_id).toBe('INV-01');
  });

  it('filters by vendor', () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useFilteredInvoices(mockInvoices, mockResults, filters),
      { initialProps: { filters: defaultFilters } }
    );

    rerender({
      filters: { ...defaultFilters, vendor: 'VEND-GLOBEX' }
    });

    expect(result.current).toHaveLength(1);
    expect(result.current[0].vendor_id).toBe('VEND-GLOBEX');
  });

  it('filters by search term', () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useFilteredInvoices(mockInvoices, mockResults, filters),
      { initialProps: { filters: defaultFilters } }
    );

    rerender({
      filters: { ...defaultFilters, search: 'INV-02' }
    });

    expect(result.current).toHaveLength(1);
    expect(result.current[0].invoice_id).toBe('INV-02');
  });

  it('filters by date range', () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useFilteredInvoices(mockInvoices, mockResults, filters),
      { initialProps: { filters: defaultFilters } }
    );

    rerender({
      filters: {
        ...defaultFilters,
        dateRange: {
          from: new Date('2024-01-18'),
          to: new Date('2024-01-22'),
        }
      }
    });

    expect(result.current).toHaveLength(1);
    expect(result.current[0].invoice_id).toBe('INV-02');
  });

  it('combines multiple filters', () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useFilteredInvoices(mockInvoices, mockResults, filters),
      { initialProps: { filters: defaultFilters } }
    );

    rerender({
      filters: {
        ...defaultFilters,
        status: 'ESCALATE_HUMAN',
        vendor: 'VEND-ACME',
      }
    });

    expect(result.current).toHaveLength(1);
    expect(result.current[0].invoice_id).toBe('INV-03');
  });

  it('returns empty array when no matches', () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useFilteredInvoices(mockInvoices, mockResults, filters),
      { initialProps: { filters: defaultFilters } }
    );

    rerender({
      filters: { ...defaultFilters, search: 'NONEXISTENT' }
    });

    expect(result.current).toHaveLength(0);
  });

  it('search is case insensitive', () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useFilteredInvoices(mockInvoices, mockResults, filters),
      { initialProps: { filters: defaultFilters } }
    );

    rerender({
      filters: { ...defaultFilters, search: 'inv-01' }
    });

    expect(result.current).toHaveLength(1);
    expect(result.current[0].invoice_id).toBe('INV-01');
  });

  it('search matches PO ID and vendor ID', () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useFilteredInvoices(mockInvoices, mockResults, filters),
      { initialProps: { filters: defaultFilters } }
    );

    rerender({
      filters: { ...defaultFilters, search: 'PO-1002' }
    });

    expect(result.current).toHaveLength(1);
    expect(result.current[0].invoice_id).toBe('INV-03');
  });
});