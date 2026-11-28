/**
 * Dashboard view — overview stats and recent activity.
 * Data-first, precise, trustworthy.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  AlertTriangle,
  CheckCircle2,
  Clock,
  TrendingUp,
  TrendingDown,
  ExternalLink,
} from 'lucide-react';
import { useInvoices, useAuditLog } from '@/hooks/useInvoices';
import type { Decision } from '@/types';
import './Dashboard.css';

export function Dashboard() {
  const { invoices, results, loading: invoicesLoading, error: invoicesError } = useInvoices();
  const { stats, loading: auditLoading, refresh } = useAuditLog();

  const [statsCards, setStatsCards] = useState<StatCard[]>([]);

  useEffect(() => {
    if (invoices.length > 0 && results) {
      const autoStaged = invoices.filter(inv => results[inv.invoice_id]?.decision === 'AUTO_STAGE').length;
      const escalated = invoices.filter(inv => results[inv.invoice_id]?.decision === 'ESCALATE_HUMAN').length;
      const pending = invoices.filter(inv => !results[inv.invoice_id]).length;

      setStatsCards([
        { label: 'Total Invoices', value: invoices.length, icon: FileText, trend: null },
        { label: 'Auto-Staged', value: autoStaged, icon: CheckCircle2, color: 'success', trend: { value: '+12%', up: true } },
        { label: 'Escalated', value: escalated, icon: AlertTriangle, color: 'danger', trend: { value: '-3%', up: false } },
        { label: 'Pending Review', value: pending, icon: Clock, color: 'warning', trend: null },
      ]);
    }
  }, [invoices, results]);

  // Compute rule failure breakdown from audit stats
  const ruleFailures = stats?.rule_failure_counts || {};
  const topFailures = Object.entries(ruleFailures)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3);

  if (invoicesLoading || auditLoading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Dashboard</h1>
          <p className="dashboard-subtitle">Invoice reconciliation overview</p>
        </div>
        <button className="btn btn-primary" onClick={refresh}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
          Refresh
        </button>
      </header>

      {invoicesError && (
        <div className="alert alert-warning" role="alert">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>{invoicesError}</span>
        </div>
      )}

      {/* Stats Grid */}
      <section className="stats-grid" aria-label="Key metrics">
        {statsCards.map((card, i) => (
          <StatCard key={i} {...card} />
        ))}
      </section>

      <div className="dashboard-grid">
        {/* Recent Invoices */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Invoices</h2>
            <Link to="/invoices" className="view-all">
              View all
              <ExternalLink size={12} aria-hidden="true" />
            </Link>
          </div>
          <div className="invoice-list">
            {invoices.slice(0, 5).map(invoice => {
              const result = results[invoice.invoice_id];
              const decision = result?.decision;
              return (
                <Link key={invoice.invoice_id} to={`/invoices/${invoice.invoice_id}`} className="invoice-row">
                  <div className="invoice-info">
                    <span className="invoice-id data-id">{invoice.invoice_id}</span>
                    <span className="invoice-vendor">{invoice.vendor_id}</span>
                  </div>
                  <div className="invoice-meta">
                    <DecisionBadge decision={decision} />
                    <span className="invoice-amount data-amount">{formatCurrency(invoice.currency, invoice.line_items.reduce((sum: number, li) => sum + (li.qty_billed || 0) * li.unit_price, 0))}</span>
                  </div>
                </Link>
              );
            })}
            {invoices.length === 0 && (
              <div className="empty-state inline">
                <p>No invoices yet</p>
              </div>
            )}
          </div>
        </section>

        {/* Rule Failure Breakdown */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Top Rule Failures</h2>
          </div>
          {topFailures.length > 0 ? (
            <ul className="failure-list">
              {topFailures.map(([rule, count]) => (
                <li key={rule} className="failure-item">
                  <span className="failure-rule">{formatRuleName(rule)}</span>
                  <span className="failure-count data-code">{count} failures</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-state inline">
              <p>No rule failures recorded</p>
            </div>
          )}
        </section>

        {/* Audit Stats */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Audit Trail</h2>
          </div>
          {stats && (
            <dl className="stats-list">
              <div><dt>Total Records</dt><dd className="data-code">{stats.total_records}</dd></div>
              <div><dt>Auto-Staged</dt><dd className="data-code text-success">{stats.auto_staged}</dd></div>
              <div><dt>Escalated</dt><dd className="data-code text-danger">{stats.escalated}</dd></div>
              <div>
                <dt>Auto-Stage Rate</dt>
                <dd className="data-code">{stats.total_records > 0 ? Math.round(stats.auto_staged / stats.total_records * 100) : 0}%</dd>
              </div>
            </dl>
          )}
        </section>
      </div>
    </div>
  );
}

interface StatCard {
  label: string;
  value: number;
  icon: React.ElementType;
  color?: 'success' | 'danger' | 'warning' | 'info';
  trend?: { value: string; up: boolean } | null;
}

function StatCard({ label, value, icon: Icon, color = 'info', trend }: StatCard) {
  const colorClasses = {
    success: { icon: 'stat-icon-success', trend: 'trend-up' },
    danger: { icon: 'stat-icon-danger', trend: 'trend-down' },
    warning: { icon: 'stat-icon-warning', trend: 'trend-down' },
    info: { icon: 'stat-icon-info', trend: 'trend-up' },
  };
  const c = colorClasses[color];

  return (
    <article className="stat-card">
      <div className="stat-content">
        <div className={`stat-icon ${c.icon}`}>
          <Icon size={22} aria-hidden="true" />
        </div>
        <div>
          <p className="stat-label">{label}</p>
          <p className="stat-value data-code">{value.toLocaleString()}</p>
        </div>
      </div>
      {trend && (
        <div className={`stat-trend ${c.trend}`}>
          {trend.up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
          <span>{trend.value}</span>
        </div>
      )}
    </article>
  );
}

function DecisionBadge({ decision }: { decision?: Decision }) {
  if (!decision) {
    return <span className="badge badge-warning">Pending</span>;
  }
  return decision === 'AUTO_STAGE'
    ? <span className="badge badge-success">Auto-Staged</span>
    : <span className="badge badge-danger">Escalated</span>;
}

function DashboardSkeleton() {
  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="skeleton skeleton-text wide" />
        <div className="skeleton skeleton-text narrow" />
      </header>
      <section className="stats-grid">
        {[1, 2, 3, 4].map(i => <div key={i} className="stat-card skeleton" />)}
      </section>
      <div className="dashboard-grid">
        {[1, 2, 3].map(i => <div key={i} className="card skeleton" style={{ minHeight: '220px' }} />)}
      </div>
    </div>
  );
}

function formatCurrency(currency: string, amount: number): string {
  const symbols: Record<string, string> = { INR: '₹', USD: '$', EUR: '€' };
  return `${symbols[currency] || currency} ${amount.toLocaleString()}`;
}

function formatRuleName(rule: string): string {
  const labels: Record<string, string> = {
    po_existence_state: 'PO Existence & State',
    vendor_autonomy_flag: 'Vendor Autonomy Flag',
    line_item_qty_match: 'Line-Item & Quantity Match',
    unit_price_variance: 'Unit-Price Variance',
    terms_currency_match: 'Terms & Currency Match',
    financial_spend_cap: 'Financial Spend Cap',
  };
  return labels[rule] || rule;
}