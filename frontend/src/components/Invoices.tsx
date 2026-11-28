/**
 * Invoices list view with filtering, sorting, and pagination.
 * Dense, precise, keyboard-friendly — built for AP workflows.
 */

import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Filter,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from 'lucide-react';
import { useInvoices, useFilteredInvoices } from '@/hooks/useInvoices';
import type { Invoice, Decision, FilterState, Currency } from '@/types';
import './Invoices.css';

const ITEMS_PER_PAGE = 10;
const VENDORS = ['VEND-ACME', 'VEND-GLOBEX', 'VEND-STARK'];

type SortKey = keyof Invoice | 'decision' | 'total';

export function Invoices() {
  const { invoices, results, loading, error, reconcileInvoice } = useInvoices();
  const [filters, setFilters] = useState<FilterState>({
    status: 'ALL',
    vendor: '',
    dateRange: { from: null, to: null },
    search: '',
  });
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({
    key: 'invoice_date',
    direction: 'desc',
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const filteredInvoices = useFilteredInvoices(invoices, results, filters);
  const sortedInvoices = useMemo(() => {
    return [...filteredInvoices].sort((a, b) => {
      let aVal: string | number = a[sortConfig.key as keyof Invoice] as string | number;
      let bVal: string | number = b[sortConfig.key as keyof Invoice] as string | number;

      // Handle computed fields
      if (sortConfig.key === 'decision') {
        aVal = results[a.invoice_id]?.decision || '';
        bVal = results[b.invoice_id]?.decision || '';
      } else if (sortConfig.key === 'total') {
        aVal = a.line_items.reduce((sum: number, li) => sum + (li.qty_billed || 0) * li.unit_price, 0);
        bVal = b.line_items.reduce((sum: number, li) => sum + (li.qty_billed || 0) * li.unit_price, 0);
      }

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }

      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredInvoices, sortConfig, results]);

  const totalPages = Math.ceil(sortedInvoices.length / ITEMS_PER_PAGE);
  const paginatedInvoices = sortedInvoices.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleSort = (key: SortKey) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const handleReconcile = async (invoiceId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await reconcileInvoice(invoiceId);
  };

  const clearFilters = () => {
    setFilters({ status: 'ALL', vendor: '', dateRange: { from: null, to: null }, search: '' });
    setCurrentPage(1);
  };

  if (loading) {
    return <InvoicesSkeleton />;
  }

  return (
    <div className="invoices-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">Invoices</h1>
          <p className="view-subtitle">{invoices.length} total invoices</p>
        </div>
      </header>

      {error && (
        <div className="alert alert-warning" role="alert">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>{error}</span>
        </div>
      )}

      {/* Filters Bar */}
      <section className="filters-bar">
        <div className="search-box">
          <Search size={18} aria-hidden="true" />
          <input
            type="text"
            placeholder="Search invoices, POs, vendors…"
            value={filters.search}
            onChange={e => setFilters(prev => ({ ...prev, search: e.target.value, currentPage: 1 }))}
            className="input"
            aria-label="Search invoices"
          />
        </div>

        <div className="filter-group">
          <select
            value={filters.status}
            onChange={e => setFilters(prev => ({ ...prev, status: e.target.value as Decision | 'ALL', currentPage: 1 }))}
            className="input select"
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="AUTO_STAGE">Auto-Staged</option>
            <option value="ESCALATE_HUMAN">Escalated</option>
          </select>

          <select
            value={filters.vendor}
            onChange={e => setFilters(prev => ({ ...prev, vendor: e.target.value, currentPage: 1 }))}
            className="input select"
            aria-label="Filter by vendor"
          >
            <option value="">All Vendors</option>
            {VENDORS.map(v => <option key={v} value={v}>{v}</option>)}
          </select>

          <button className="btn btn-secondary" onClick={clearFilters} type="button">
            <Filter size={16} aria-hidden="true" />
            Clear
          </button>
        </div>
      </section>

      {/* Results Count */}
      <div className="results-info">
        Showing <strong>{paginatedInvoices.length}</strong> of <strong>{filteredInvoices.length}</strong> invoices
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="table invoices-table">
          <thead>
            <tr>
              <th className="col-id" scope="col">
                <button className="sortable" onClick={() => handleSort('invoice_id')}>
                  Invoice ID
                  <SortIndicator direction={sortConfig.key === 'invoice_id' ? sortConfig.direction : null} />
                </button>
              </th>
              <th className="col-vendor" scope="col">
                <button className="sortable" onClick={() => handleSort('vendor_id')}>
                  Vendor
                  <SortIndicator direction={sortConfig.key === 'vendor_id' ? sortConfig.direction : null} />
                </button>
              </th>
              <th className="col-po" scope="col">
                <button className="sortable" onClick={() => handleSort('po_id')}>
                  PO
                  <SortIndicator direction={sortConfig.key === 'po_id' ? sortConfig.direction : null} />
                </button>
              </th>
              <th className="col-date" scope="col">
                <button className="sortable" onClick={() => handleSort('invoice_date')}>
                  Date
                  <SortIndicator direction={sortConfig.key === 'invoice_date' ? sortConfig.direction : null} />
                </button>
              </th>
              <th className="col-amount align-right" scope="col">
                <button className="sortable" onClick={() => handleSort('total')}>
                  Amount
                  <SortIndicator direction={sortConfig.key === 'total' ? sortConfig.direction : null} />
                </button>
              </th>
              <th className="col-decision" scope="col">
                <button className="sortable" onClick={() => handleSort('decision')}>
                  Decision
                  <SortIndicator direction={sortConfig.key === 'decision' ? sortConfig.direction : null} />
                </button>
              </th>
              <th className="col-autonomy" scope="col">Autonomy</th>
              <th className="col-actions" scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedInvoices.map(invoice => {
              const result = results[invoice.invoice_id];
              const decision = result?.decision;
              const autonomy = result?.autonomy_mode;
              const isExpanded = expandedRow === invoice.invoice_id;

              return (
                <>
                  <tr
                    key={`${invoice.invoice_id}-row`}
                    className={`invoice-row ${isExpanded ? 'expanded' : ''}`}
                    onClick={() => setExpandedRow(prev => prev === invoice.invoice_id ? null : invoice.invoice_id)}
                  >
                    <td className="col-id">
                      <Link to={`/invoices/${invoice.invoice_id}`} onClick={e => e.stopPropagation()} className="data-id">
                        {invoice.invoice_id}
                      </Link>
                    </td>
                    <td className="col-vendor">{invoice.vendor_id}</td>
                    <td className="col-po">{invoice.po_id}</td>
                    <td className="col-date data-date">{formatDate(invoice.invoice_date)}</td>
                    <td className="col-amount align-right">
                      <span className="data-amount">{formatCurrency(invoice.currency, invoice.line_items.reduce((sum: number, li) => sum + (li.qty_billed || 0) * li.unit_price, 0))}</span>
                    </td>
                    <td className="col-decision">
                      <DecisionBadge decision={decision} />
                    </td>
                    <td className="col-autonomy">
                      {autonomy && (
                        <span className={`badge ${autonomy === 'L0_AUTO' ? 'badge-info' : 'badge-warning'}`}>
                          {autonomy === 'L0_AUTO' ? 'L0 Auto' : 'L1 Escalate'}
                        </span>
                      )}
                    </td>
                    <td className="col-actions">
                      <div className="action-cell">
                        <button
                          className="btn btn-icon btn-ghost"
                          onClick={e => handleReconcile(invoice.invoice_id, e)}
                          disabled={!!decision}
                          title={decision ? 'Already processed' : 'Reconcile'}
                          aria-label={decision ? 'Already processed' : `Reconcile ${invoice.invoice_id}`}
                        >
                          <MoreHorizontal size={16} aria-hidden="true" />
                        </button>
                        <ChevronDown size={16} className={`expand-icon ${isExpanded ? 'rotated' : ''}`} aria-hidden="true" />
                      </div>
                    </td>
                  </tr>
                  {isExpanded && result && (
                    <tr key={`${invoice.invoice_id}-expanded`} className="expanded-row">
                      <td colSpan={9}>
                        <div className="expanded-content">
                          <div className="expanded-section">
                            <h4>Summary</h4>
                            <p>{result.summary_memo}</p>
                          </div>
                          {result.violations.length > 0 && (
                            <div className="expanded-section">
                              <h4>Violations</h4>
                              <ul>
                                {result.violations.map((v, i) => (
                                  <li key={i}><strong>{v.rule}:</strong> {v.message}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {Object.keys(result.redacted_metadata).length > 0 && (
                            <div className="expanded-section">
                              <h4>Redacted Metadata</h4>
                              <dl>
                                {Object.entries(result.redacted_metadata).map(([k, v]) => (
                                  <div key={k}><dt>{k}</dt><dd className="data-code">{v}</dd></div>
                                ))}
                              </dl>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      </div>

      {paginatedInvoices.length === 0 && (
        <div className="empty-state">
          <svg className="empty-state-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
          <p className="empty-state-title">No invoices match your filters</p>
          <p className="empty-state-text">Try adjusting your search or filter criteria.</p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="pagination" aria-label="Pagination">
          <button className="page-btn" onClick={() => setCurrentPage(1)} disabled={currentPage === 1} aria-label="First page"><ChevronLeft size={16} /><ChevronLeft size={16} /></button>
          <button className="page-btn" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} aria-label="Previous page"><ChevronLeft size={16} /></button>
          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            let pageNum: number;
            if (totalPages <= 5) {
              pageNum = i + 1;
            } else if (currentPage <= 3) {
              pageNum = i + 1;
            } else if (currentPage >= totalPages - 2) {
              pageNum = totalPages - 4 + i;
            } else {
              pageNum = currentPage - 2 + i;
            }
            return (
              <button
                key={pageNum}
                className={`page-btn ${currentPage === pageNum ? 'active' : ''}`}
                onClick={() => setCurrentPage(pageNum)}
                aria-label={`Page ${pageNum}`}
                aria-current={currentPage === pageNum ? 'page' : undefined}
              >
                {pageNum}
              </button>
            );
          })}
          <button className="page-btn" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} aria-label="Next page"><ChevronRight size={16} /></button>
          <button className="page-btn" onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} aria-label="Last page"><ChevronRight size={16} /><ChevronRight size={16} /></button>
        </nav>
      )}
    </div>
  );
}

function SortIndicator({ direction }: { direction: 'asc' | 'desc' | null }) {
  if (!direction) return <span className="sort-neutral"><ChevronUp size={12} /><ChevronDown size={12} /></span>;
  return direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />;
}

function DecisionBadge({ decision }: { decision?: Decision }) {
  if (!decision) {
    return <span className="badge badge-warning">Pending</span>;
  }
  return decision === 'AUTO_STAGE'
    ? <span className="badge badge-success">Auto-Staged</span>
    : <span className="badge badge-danger">Escalated</span>;
}

function InvoicesSkeleton() {
  return (
    <div className="invoices-view">
      <header className="view-header">
        <div className="skeleton skeleton-text wide" />
        <div className="skeleton skeleton-text narrow" />
      </header>
      <section className="filters-bar skeleton">
        <div className="skeleton skeleton-rect" style={{ width: '320px' }} />
        <div className="skeleton skeleton-rect" style={{ width: '160px' }} />
      </section>
      <div className="table-container">
        <table className="table invoices-table">
          <thead>
            <tr>
              {[...Array(8)].map((_, i) => <th key={i} className="skeleton" style={{ height: '32px' }} />)}
            </tr>
          </thead>
          <tbody>
            {[...Array(5)].map((_, i) => (
              <tr key={i}>
                {[...Array(9)].map((_, j) => <td key={j} className="skeleton" style={{ height: '48px' }} />)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatCurrency(currency: Currency, amount: number): string {
  const symbols: Record<Currency, string> = { INR: '₹', USD: '$', EUR: '€' };
  return `${symbols[currency]} ${amount.toLocaleString()}`;
}