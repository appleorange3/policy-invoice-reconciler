/**
 * Audit Log view — displays immutable audit trail with filtering.
 * Precise, traceable, export-ready.
 */

import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Filter,
  Download,
  ChevronLeft,
  ChevronRight,
  FileText,
} from 'lucide-react';
import { useAuditLog } from '@/hooks/useInvoices';
import type { AuditRecord, Decision, AutonomyMode } from '@/types';
import './Audit.css';

const ITEMS_PER_PAGE = 15;

export function Audit() {
  const { auditRecords, stats, loading, error, refresh } = useAuditLog();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<Decision | 'ALL'>('ALL');
  const [autonomyFilter, setAutonomyFilter] = useState<AutonomyMode | 'ALL'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedRecord, setExpandedRecord] = useState<string | null>(null);

  const filteredRecords = useMemo(() => {
    return auditRecords.filter(record => {
      if (statusFilter !== 'ALL' && record.decision !== statusFilter) return false;
      if (autonomyFilter !== 'ALL' && record.autonomy_mode !== autonomyFilter) return false;
      if (search) {
        const s = search.toLowerCase();
        if (!record.invoice_id.toLowerCase().includes(s) &&
            !record.po_id.toLowerCase().includes(s) &&
            !record.vendor_id.toLowerCase().includes(s)) {
          return false;
        }
      }
      return true;
    });
  }, [auditRecords, search, statusFilter, autonomyFilter]);

  const totalPages = Math.ceil(filteredRecords.length / ITEMS_PER_PAGE);
  const paginatedRecords = filteredRecords.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const exportAudit = () => {
    // In a real app, this would fetch from the API and trigger download
    alert('Export functionality would download the audit log as JSONL');
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setAutonomyFilter('ALL');
    setCurrentPage(1);
  };

  if (loading) {
    return <AuditSkeleton />;
  }

  return (
    <div className="audit-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">Audit Log</h1>
          <p className="view-subtitle">Immutable reconciliation trail</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={refresh} type="button">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
            Refresh
          </button>
          <button className="btn btn-primary" onClick={exportAudit} type="button">
            <Download size={16} aria-hidden="true" />
            Export JSONL
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert-warning" role="alert">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>{error}</span>
        </div>
      )}

      {/* Stats Summary */}
      {stats && (
        <section className="audit-stats-bar" aria-label="Audit statistics">
          <StatItem label="Total Records" value={stats.total_records} />
          <StatItem label="Auto-Staged" value={stats.auto_staged} variant="success" />
          <StatItem label="Escalated" value={stats.escalated} variant="danger" />
          <StatItem
            label="Auto-Stage Rate"
            value={`${stats.total_records > 0 ? Math.round(stats.auto_staged / stats.total_records * 100) : 0}%`}
            variant="info"
          />
        </section>
      )}

      {/* Filters */}
      <section className="filters-bar">
        <div className="search-box">
          <Search size={18} aria-hidden="true" />
          <input
            type="text"
            placeholder="Search invoice, PO, vendor…"
            value={search}
            onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            className="input"
            aria-label="Search audit records"
          />
        </div>

        <div className="filter-group">
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value as Decision | 'ALL'); setCurrentPage(1); }}
            className="input select"
            aria-label="Filter by decision"
          >
            <option value="ALL">All Decisions</option>
            <option value="AUTO_STAGE">Auto-Staged</option>
            <option value="ESCALATE_HUMAN">Escalated</option>
          </select>

          <select
            value={autonomyFilter}
            onChange={e => { setAutonomyFilter(e.target.value as AutonomyMode | 'ALL'); setCurrentPage(1); }}
            className="input select"
            aria-label="Filter by autonomy mode"
          >
            <option value="ALL">All Autonomy</option>
            <option value="L0_AUTO">L0 Auto</option>
            <option value="L1_ESCALATE">L1 Escalate</option>
          </select>

          <button className="btn btn-secondary" onClick={clearFilters} type="button">
            <Filter size={16} aria-hidden="true" />
            Clear
          </button>
        </div>
      </section>

      {/* Results Count */}
      <div className="results-info">
        Showing <strong>{paginatedRecords.length}</strong> of <strong>{filteredRecords.length}</strong> records
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="table audit-table">
          <thead>
            <tr>
              <th scope="col" style={{ width: '160px' }}>Timestamp</th>
              <th scope="col" style={{ width: '120px' }}>Invoice</th>
              <th scope="col" style={{ width: '100px' }}>PO</th>
              <th scope="col" style={{ width: '140px' }}>Vendor</th>
              <th scope="col" style={{ width: '130px' }}>Decision</th>
              <th scope="col" style={{ width: '110px' }}>Autonomy</th>
              <th scope="col" style={{ width: '120px' }}>Rules Failed</th>
              <th scope="col" style={{ width: '120px' }} className="align-right">Amount</th>
              <th scope="col" style={{ width: '50px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedRecords.map(record => {
              const isExpanded = expandedRecord === record.invoice_id + record.timestamp;

              return (
                <>
                  <tr
                    key={`${record.invoice_id}-${record.timestamp}`}
                    className={`audit-row ${isExpanded ? 'expanded' : ''}`}
                    onClick={() => setExpandedRecord(prev => prev === record.invoice_id + record.timestamp ? null : record.invoice_id + record.timestamp)}
                  >
                    <td className="data-date">{formatTimestamp(record.timestamp)}</td>
                    <td className="col-invoice">
                      <Link to={`/invoices/${record.invoice_id}`} onClick={e => e.stopPropagation()} className="data-id">
                        {record.invoice_id}
                      </Link>
                    </td>
                    <td>{record.po_id}</td>
                    <td>{record.vendor_id}</td>
                    <td>
                      <DecisionBadge decision={record.decision} />
                    </td>
                    <td>
                      <span className={`badge ${record.autonomy_mode === 'L0_AUTO' ? 'badge-info' : 'badge-warning'}`}>
                        {record.autonomy_mode === 'L0_AUTO' ? 'L0 Auto' : 'L1 Escalate'}
                      </span>
                    </td>
                    <td>
                      {record.rules_failed.length > 0 ? (
                        <span className="rules-failed data-code">{record.rules_failed.length} failed</span>
                      ) : (
                        <span className="rules-passed">All passed</span>
                      )}
                    </td>
                    <td className="align-right">
                      <span className="data-amount">{formatCurrency(record.total_billed)}</span>
                    </td>
                    <td className="col-actions">
                      <FileText size={16} className={`expand-icon ${isExpanded ? 'rotated' : ''}`} aria-hidden="true" />
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr key={`${record.invoice_id}-${record.timestamp}-expanded`} className="expanded-row">
                      <td colSpan={9}>
                        <div className="expanded-content">
                          <AuditDetail record={record} />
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

      {filteredRecords.length === 0 && (
        <div className="empty-state">
          <FileText className="empty-state-icon" size={48} aria-hidden="true" />
          <p className="empty-state-title">No audit records match your filters</p>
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
            if (totalPages <= 5) pageNum = i + 1;
            else if (currentPage <= 3) pageNum = i + 1;
            else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
            else pageNum = currentPage - 2 + i;
            return <button key={pageNum} className={`page-btn ${currentPage === pageNum ? 'active' : ''}`} onClick={() => setCurrentPage(pageNum)} aria-label={`Page ${pageNum}`} aria-current={currentPage === pageNum ? 'page' : undefined}>{pageNum}</button>;
          })}
          <button className="page-btn" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} aria-label="Next page"><ChevronRight size={16} /></button>
          <button className="page-btn" onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} aria-label="Last page"><ChevronRight size={16} /><ChevronRight size={16} /></button>
        </nav>
      )}
    </div>
  );
}

function StatItem({ label, value, variant = 'neutral' }: { label: string; value: string | number; variant?: 'success' | 'danger' | 'info' | 'neutral' }) {
  const variants = {
    success: { bg: 'bg-success', text: 'text-success', border: 'border-success' },
    danger: { bg: 'bg-danger', text: 'text-danger', border: 'border-danger' },
    info: { bg: 'bg-info', text: 'text-info', border: 'border-info' },
    neutral: { bg: 'bg-neutral', text: 'text-neutral', border: 'border-neutral' },
  };
  const v = variants[variant];

  return (
    <div className={`stat-item ${v.bg} ${v.text} ${v.border}`}>
      <p className="stat-item-label">{label}</p>
      <p className="stat-item-value data-code">{value}</p>
    </div>
  );
}

function DecisionBadge({ decision }: { decision: Decision }) {
  return decision === 'AUTO_STAGE'
    ? <span className="badge badge-success">Auto-Staged</span>
    : <span className="badge badge-danger">Escalated</span>;
}

function AuditDetail({ record }: { record: AuditRecord }) {
  return (
    <div className="audit-detail">
      <div className="detail-grid">
        <div className="detail-section">
          <h4>Identifiers</h4>
          <dl>
            <div><dt>Invoice ID</dt><dd className="data-id">{record.invoice_id}</dd></div>
            <div><dt>PO ID</dt><dd>{record.po_id}</dd></div>
            <div><dt>Vendor ID</dt><dd>{record.vendor_id}</dd></div>
            <div><dt>Timestamp</dt><dd className="data-date">{formatTimestamp(record.timestamp, true)}</dd></div>
          </dl>
        </div>

        <div className="detail-section">
          <h4>Decision</h4>
          <dl>
            <div><dt>Decision</dt><dd><DecisionBadge decision={record.decision} /></dd></div>
            <div><dt>Autonomy Mode</dt><dd><span className={`badge ${record.autonomy_mode === 'L0_AUTO' ? 'badge-info' : 'badge-warning'}`}>{record.autonomy_mode}</span></dd></div>
            <div><dt>Total Billed</dt><dd className="data-amount">{formatCurrency(record.total_billed)}</dd></div>
          </dl>
        </div>

        <div className="detail-section">
          <h4>Rules Checked</h4>
          <dl>
            <div><dt>Checked ({record.rules_checked.length})</dt><dd>{record.rules_checked.join(', ')}</dd></div>
            <div><dt>Passed ({record.rules_passed.length})</dt><dd className="text-success">{record.rules_passed.join(', ') || 'None'}</dd></div>
            <div><dt>Failed ({record.rules_failed.length})</dt><dd className="text-danger">{record.rules_failed.join(', ') || 'None'}</dd></div>
          </dl>
        </div>

        {record.violations.length > 0 && (
          <div className="detail-section full-width">
            <h4>Violations</h4>
            <ul>
              {record.violations.map((v, i) => (
                <li key={i}><strong>{v.rule}:</strong> {v.message}</li>
              ))}
            </ul>
          </div>
        )}

        {Object.keys(record.redacted_metadata).length > 0 && (
          <div className="detail-section full-width">
            <h4>Redacted Metadata</h4>
            <dl>
              {Object.entries(record.redacted_metadata).map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd className="data-code">{v}</dd></div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}

function AuditSkeleton() {
  return (
    <div className="audit-view">
      <header className="view-header">
        <div className="skeleton skeleton-text wide" />
        <div className="skeleton skeleton-text narrow" />
      </header>
      <section className="audit-stats-bar skeleton">
        <div className="stat-item skeleton" /><div className="stat-item skeleton" /><div className="stat-item skeleton" /><div className="stat-item skeleton" />
      </section>
      <section className="filters-bar skeleton">
        <div className="skeleton skeleton-rect" style={{ width: '320px' }} />
        <div className="skeleton skeleton-rect" style={{ width: '160px' }} />
      </section>
      <div className="table-container">
        <table className="table audit-table">
          <thead>
            <tr>
              {[...Array(9)].map((_, i) => <th key={i} className="skeleton" style={{ height: '32px' }} />)}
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

function formatTimestamp(iso: string, full = false): string {
  const date = new Date(iso);
  if (full) {
    return date.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
  }
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatCurrency(amount: number): string {
  return amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}