/**
 * Review Queue — human review interface for escalated invoices.
 * Focused, decisive, audit-ready.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Eye,
  FileText,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { useInvoices } from '@/hooks/useInvoices';
import type { Invoice, Violation } from '@/types';
import './Review.css';

export function Review() {
  const { invoices, results, loading, error } = useInvoices();
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject' | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  // Get escalated invoices that need review
  const escalatedInvoices = invoices.filter(inv => {
    const result = results[inv.invoice_id];
    return result?.decision === 'ESCALATE_HUMAN';
  });

  // Get auto-staged for reference
  const autoStagedInvoices = invoices.filter(inv => {
    const result = results[inv.invoice_id];
    return result?.decision === 'AUTO_STAGE';
  });

  const handleApprove = (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setReviewAction('approve');
    setReviewNotes('');
  };

  const handleReject = (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setReviewAction('reject');
    setReviewNotes('');
  };

  const confirmAction = async () => {
    if (!selectedInvoice || !reviewAction) return;
    setProcessing(true);
    // In a real app, this would call an approval API
    await new Promise(r => setTimeout(r, 500));
    setProcessing(false);
    setSelectedInvoice(null);
    setReviewAction(null);
    setReviewNotes('');
    alert(`${reviewAction === 'approve' ? 'Approved' : 'Rejected'} ${selectedInvoice.invoice_id}`);
  };

  const closeModal = () => {
    setSelectedInvoice(null);
    setReviewAction(null);
    setReviewNotes('');
  };

  if (loading) {
    return <ReviewSkeleton />;
  }

  return (
    <div className="review-view">
      <header className="view-header">
        <div>
          <h1 className="view-title">Review Queue</h1>
          <p className="view-subtitle">{escalatedInvoices.length} invoices awaiting human review</p>
        </div>
        <button className="btn btn-secondary" onClick={() => {}} disabled>
          <RefreshCw size={16} aria-hidden="true" />
          Refresh
        </button>
      </header>

      {error && (
        <div className="alert alert-warning" role="alert">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>{error}</span>
        </div>
      )}

      {/* Summary Cards */}
      <section className="summary-cards" aria-label="Review metrics">
        <SummaryCard
          label="Awaiting Review"
          value={escalatedInvoices.length}
          icon={AlertTriangle}
          variant="danger"
        />
        <SummaryCard
          label="Auto-Staged"
          value={autoStagedInvoices.length}
          icon={CheckCircle2}
          variant="success"
        />
        <SummaryCard
          label="Total Processed"
          value={invoices.filter(inv => results[inv.invoice_id]).length}
          icon={FileText}
          variant="info"
        />
      </section>

      {/* Escalated Invoices Table */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Escalated Invoices</h2>
          {escalatedInvoices.length === 0 && (
            <span className="badge badge-success">All caught up</span>
          )}
        </div>

        {escalatedInvoices.length > 0 ? (
          <div className="table-container">
            <table className="table review-table">
              <thead>
                <tr>
                  <th scope="col">Invoice</th>
                  <th scope="col">Vendor</th>
                  <th scope="col">PO</th>
                  <th scope="col">Date</th>
                  <th scope="col" className="align-right">Amount</th>
                  <th scope="col">Violations</th>
                  <th scope="col">Priority</th>
                  <th scope="col" style={{ width: '120px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {escalatedInvoices.map(invoice => {
                  const result = results[invoice.invoice_id];
                  const violations = result?.violations || [];
                  const priority = getPriority(violations);
                  const amount = invoice.line_items.reduce((sum: number, li) => sum + (li.qty_billed || 0) * li.unit_price, 0);

                  return (
                    <tr key={invoice.invoice_id}>
                      <td>
                        <Link to={`/invoices/${invoice.invoice_id}`} className="data-id invoice-link">
                          {invoice.invoice_id}
                        </Link>
                      </td>
                      <td>{invoice.vendor_id}</td>
                      <td>{invoice.po_id}</td>
                      <td className="data-date">{formatDate(invoice.invoice_date)}</td>
                      <td className="align-right">
                        <span className="data-amount">{formatCurrency(invoice.currency, amount)}</span>
                      </td>
                      <td>
                        <div className="violations-preview">
                          {violations.slice(0, 2).map((v, i) => (
                            <span key={i} className="badge badge-warning">{v.rule}</span>
                          ))}
                          {violations.length > 2 && (
                            <span className="badge badge-neutral">+{violations.length - 2} more</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <PriorityBadge priority={priority} />
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="btn btn-icon btn-ghost"
                            onClick={() => handleApprove(invoice)}
                            title="Approve"
                            aria-label={`Approve ${invoice.invoice_id}`}
                          >
                            <CheckCircle2 size={16} aria-hidden="true" />
                          </button>
                          <button
                            className="btn btn-icon btn-ghost"
                            onClick={() => handleReject(invoice)}
                            title="Reject"
                            aria-label={`Reject ${invoice.invoice_id}`}
                          >
                            <XCircle size={16} aria-hidden="true" />
                          </button>
                          <Link to={`/invoices/${invoice.invoice_id}`} className="btn btn-icon btn-ghost" title="View Details" aria-label={`View ${invoice.invoice_id} details`}>
                            <Eye size={16} aria-hidden="true" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <CheckCircle2 className="empty-state-icon" size={48} aria-hidden="true" />
            <p className="empty-state-title">All caught up</p>
            <p className="empty-state-text">No invoices awaiting review.</p>
          </div>
        )}
      </section>

      {/* Recent Auto-Staged */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Recently Auto-Staged</h2>
        </div>
        <div className="recent-auto-staged">
          {autoStagedInvoices.slice(0, 5).map(invoice => {
            const amount = invoice.line_items.reduce((sum: number, li) => sum + (li.qty_billed || 0) * li.unit_price, 0);
            return (
              <Link key={invoice.invoice_id} to={`/invoices/${invoice.invoice_id}`} className="recent-item">
                <div>
                  <span className="recent-id data-id">{invoice.invoice_id}</span>
                  <span className="recent-vendor">{invoice.vendor_id}</span>
                </div>
                <div className="recent-meta">
                  <span className="badge badge-success">Auto-Staged</span>
                  <span className="recent-amount data-amount">{formatCurrency(invoice.currency, amount)}</span>
                </div>
              </Link>
            );
          })}
          {autoStagedInvoices.length === 0 && (
            <div className="empty-state inline">
              <p>No auto-staged invoices yet</p>
            </div>
          )}
        </div>
      </section>

      {/* Review Modal */}
      {selectedInvoice && reviewAction && (
        <div className="modal-overlay" onClick={closeModal} role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 id="modal-title" className="modal-title">
                {reviewAction === 'approve' ? 'Approve Invoice' : 'Reject Invoice'}
              </h3>
              <button className="modal-close" onClick={closeModal} aria-label="Close">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div className="modal-body">
              <div className="invoice-summary">
                <p><strong>Invoice:</strong> <span className="data-id">{selectedInvoice.invoice_id}</span></p>
                <p><strong>Vendor:</strong> {selectedInvoice.vendor_id} <strong>| PO:</strong> {selectedInvoice.po_id}</p>
                <p><strong>Amount:</strong> <span className="data-amount">{formatCurrency(selectedInvoice.currency, selectedInvoice.line_items.reduce((sum: number, li) => sum + (li.qty_billed || 0) * li.unit_price, 0))}</span></p>
              </div>

              <div className="violations-list">
                <h4>Violations to Review:</h4>
                {results[selectedInvoice.invoice_id]?.violations.map((v, i) => (
                  <div key={i} className="violation-item">
                    <strong>{v.rule}</strong>: {v.message}
                  </div>
                ))}
              </div>

              <div className="form-group">
                <label htmlFor="review-notes">Review Notes {reviewAction === 'reject' && <span className="required" aria-hidden="true">*</span>}</label>
                <textarea
                  id="review-notes"
                  className="input"
                  value={reviewNotes}
                  onChange={e => setReviewNotes(e.target.value)}
                  placeholder={reviewAction === 'reject' ? 'Explain rejection reason…' : 'Optional notes…'}
                  required={reviewAction === 'reject'}
                  rows={3}
                />
                {reviewAction === 'reject' && (
                  <p className="help-text">Required for rejection — provides audit trail.</p>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={closeModal}>
                Cancel
              </button>
              <button
                className={`btn ${reviewAction === 'reject' ? 'btn-danger' : 'btn-primary'}`}
                onClick={confirmAction}
                disabled={processing || (reviewAction === 'reject' && !reviewNotes.trim())}
              >
                {processing ? 'Processing…' : reviewAction === 'approve' ? 'Approve' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, icon: Icon, variant }: { label: string; value: number; icon: React.ElementType; variant: 'success' | 'danger' | 'info' }) {
  const variants = {
    success: { icon: 'stat-icon-success', badge: 'badge-success' },
    danger: { icon: 'stat-icon-danger', badge: 'badge-danger' },
    info: { icon: 'stat-icon-info', badge: 'badge-info' },
  };
  const v = variants[variant];

  return (
    <article className="summary-card">
      <div className={`summary-icon ${v.icon}`} aria-hidden="true">
        <Icon size={22} />
      </div>
      <div>
        <p className="summary-label">{label}</p>
        <p className="summary-value data-code">{value}</p>
      </div>
    </article>
  );
}

function PriorityBadge({ priority }: { priority: 'high' | 'medium' | 'low' }) {
  const badges = {
    high: { label: 'High', class: 'badge-danger', icon: <AlertCircle size={10} aria-hidden="true" /> },
    medium: { label: 'Medium', class: 'badge-warning', icon: <AlertTriangle size={10} aria-hidden="true" /> },
    low: { label: 'Low', class: 'badge-success', icon: <CheckCircle2 size={10} aria-hidden="true" /> },
  };
  const b = badges[priority];

  return (
    <span className={`badge ${b.class} priority-badge`}>
      {b.icon}
      <span>{b.label}</span>
    </span>
  );
}

function getPriority(violations: Violation[]): 'high' | 'medium' | 'low' {
  const highPriorityRules = ['financial_spend_cap', 'po_existence_state'];
  const mediumPriorityRules = ['unit_price_variance', 'line_item_qty_match'];

  if (violations.some(v => highPriorityRules.includes(v.rule))) return 'high';
  if (violations.some(v => mediumPriorityRules.includes(v.rule))) return 'medium';
  return 'low';
}

function ReviewSkeleton() {
  return (
    <div className="review-view">
      <header className="view-header">
        <div className="skeleton skeleton-text wide" />
        <div className="skeleton skeleton-text narrow" />
      </header>
      <section className="summary-cards">
        <div className="summary-card skeleton" /><div className="summary-card skeleton" /><div className="summary-card skeleton" />
      </section>
      <div className="card skeleton" style={{ minHeight: '320px' }} />
      <div className="card skeleton" style={{ minHeight: '180px' }} />
    </div>
  );
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatCurrency(currency: string, amount: number): string {
  const symbols: Record<string, string> = { INR: '₹', USD: '$', EUR: '€' };
  return `${symbols[currency] || currency} ${amount.toLocaleString()}`;
}