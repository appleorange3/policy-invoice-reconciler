/**
 * Tests for React components.
 */

import { vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Dashboard } from '@/components/Dashboard';
import { Invoices } from '@/components/Invoices';
import { Audit } from '@/components/Audit';
import { Review } from '@/components/Review';
import { Layout } from '@/components/Layout';
import { MemoryRouter } from 'react-router-dom';
import type { Invoice, ReconciliationResult, AuditRecord, AuditStats } from '@/types';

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
};

const mockAuditRecords: AuditRecord[] = [
  {
    timestamp: '2024-01-15T10:00:00Z',
    invoice_id: 'INV-01',
    po_id: 'PO-1001',
    vendor_id: 'VEND-ACME',
    autonomy_mode: 'L0_AUTO',
    decision: 'AUTO_STAGE',
    rules_checked: ['rule1', 'rule2'],
    rules_passed: ['rule1', 'rule2'],
    rules_failed: [],
    total_billed: 10000,
    violations: [],
    redacted_metadata: {},
  },
];

const mockStats: AuditStats = {
  total_records: 1,
  auto_staged: 1,
  escalated: 0,
  rule_failure_counts: {},
  log_path: 'audit.jsonl',
};

// Mock the hooks
vi.mock('@/hooks/useInvoices', () => ({
  useInvoices: () => ({
    invoices: mockInvoices,
    results: mockResults,
    loading: false,
    error: null,
    useMock: true,
    reconcileInvoice: vi.fn(),
    refresh: vi.fn(),
  }),
  useAuditLog: () => ({
    auditRecords: mockAuditRecords,
    stats: mockStats,
    loading: false,
    error: null,
    refresh: vi.fn(),
  }),
  useFilteredInvoices: (invoices: Invoice[], results: Record<string, ReconciliationResult>, filters: any) => {
    // Simple filter implementation for tests
    return invoices.filter(inv => {
      const result = results[inv.invoice_id];
      if (filters.status !== 'ALL' && result?.decision !== filters.status) return false;
      if (filters.vendor && inv.vendor_id !== filters.vendor) return false;
      if (filters.search) {
        const s = filters.search.toLowerCase();
        if (!inv.invoice_id.toLowerCase().includes(s) &&
            !inv.po_id.toLowerCase().includes(s) &&
            !inv.vendor_id.toLowerCase().includes(s)) {
          return false;
        }
      }
      return true;
    });
  },
}));

// Test wrapper with router
function renderWithRouter(ui: React.ReactElement) {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Layout>{ui}</Layout>
    </MemoryRouter>
  );
}

describe('Dashboard', () => {
  it('renders dashboard title', () => {
    renderWithRouter(<Dashboard />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('renders stats cards', () => {
    renderWithRouter(<Dashboard />);
    expect(screen.getByText('Total Invoices')).toBeInTheDocument();
    expect(screen.getByText('Auto-Staged')).toBeInTheDocument();
    expect(screen.getByText('Escalated')).toBeInTheDocument();
  });
});

describe('Invoices', () => {
  it('renders invoices table', () => {
    renderWithRouter(<Invoices />);
    expect(screen.getByText('Invoices')).toBeInTheDocument();
    expect(screen.getByText('INV-01')).toBeInTheDocument();
    expect(screen.getByText('INV-02')).toBeInTheDocument();
  });

  it('shows decision badges', () => {
    renderWithRouter(<Invoices />);
    expect(screen.getByText('✓ Auto-Staged')).toBeInTheDocument();
    expect(screen.getByText('⚠ Escalated')).toBeInTheDocument();
  });

  it('filters by status', () => {
    renderWithRouter(<Invoices />);
    const select = screen.getByRole('combobox', { name: /All Statuses/i });
    fireEvent.change(select, { target: { value: 'AUTO_STAGE' } });
    expect(screen.getByText('INV-01')).toBeInTheDocument();
    expect(screen.queryByText('INV-02')).not.toBeInTheDocument();
  });

  it('searches invoices', () => {
    renderWithRouter(<Invoices />);
    const searchInput = screen.getByPlaceholderText(/Search invoices/i);
    fireEvent.change(searchInput, { target: { value: 'INV-02' } });
    expect(screen.getByText('INV-02')).toBeInTheDocument();
    expect(screen.queryByText('INV-01')).not.toBeInTheDocument();
  });
});

describe('Audit', () => {
  it('renders audit log title', () => {
    renderWithRouter(<Audit />);
    expect(screen.getByText('Audit Log')).toBeInTheDocument();
  });

  it('shows audit stats', () => {
    renderWithRouter(<Audit />);
    expect(screen.getByText('Total Records')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('displays audit records in table', () => {
    renderWithRouter(<Audit />);
    expect(screen.getByText('INV-01')).toBeInTheDocument();
    expect(screen.getByText('PO-1001')).toBeInTheDocument();
  });
});

describe('Review', () => {
  it('renders review queue title', () => {
    renderWithRouter(<Review />);
    expect(screen.getByText('Review Queue')).toBeInTheDocument();
  });

  it('shows escalated invoices count', () => {
    renderWithRouter(<Review />);
    expect(screen.getByText('1 invoices awaiting human review')).toBeInTheDocument();
  });

  it('shows approve/reject buttons for escalated invoices', () => {
    renderWithRouter(<Review />);
    expect(screen.getByTitle('Approve')).toBeInTheDocument();
    expect(screen.getByTitle('Reject')).toBeInTheDocument();
  });
});

describe('Layout', () => {
  it('renders sidebar navigation', () => {
    renderWithRouter(<Dashboard />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Invoices')).toBeInTheDocument();
    expect(screen.getByText('Audit Log')).toBeInTheDocument();
    expect(screen.getByText('Review Queue')).toBeInTheDocument();
  });

  it('collapses sidebar on button click', () => {
    renderWithRouter(<Dashboard />);
    const collapseBtn = screen.getByLabelText('Collapse sidebar');
    fireEvent.click(collapseBtn);
    expect(screen.getByLabelText('Expand sidebar')).toBeInTheDocument();
  });
});