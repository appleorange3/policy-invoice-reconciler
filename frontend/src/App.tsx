/**
 * Main App component with routing.
 */

import { BrowserRouter, Routes, Route, useParams } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Dashboard } from '@/components/Dashboard';
import { Invoices } from '@/components/Invoices';
import { Audit } from '@/components/Audit';
import { Review } from '@/components/Review';
import { useInvoices } from '@/hooks/useInvoices';
import type { Currency } from '@/types';
import './App.css';

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/invoices/:invoiceId" element={<InvoiceDetail />} />
          <Route path="/audit" element={<Audit />} />
          <Route path="/audits" element={<Audit />} />
          <Route path="/review" element={<Review />} />
          <Route path="/" element={<Dashboard />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

// Invoice Detail Page
function InvoiceDetail() {
  const { invoices, results } = useInvoices();
  const { invoiceId } = useParams<{ invoiceId: string }>();

  const invoice = invoices.find(inv => inv.invoice_id === invoiceId);
  const result = invoiceId ? results[invoiceId] : null;

  if (!invoice) {
    return (
      <div className="invoice-detail">
        <div className="not-found">
          <h2>Invoice not found</h2>
          <p>Invoice {invoiceId} does not exist.</p>
        </div>
      </div>
    );
  }

  const amount = invoice.line_items.reduce((sum: number, li) => sum + (li.qty_billed || 0) * li.unit_price, 0);

  return (
    <div className="invoice-detail">
      <header className="detail-header">
        <div>
          <h1>{invoice.invoice_id}</h1>
          <p className="detail-meta">{invoice.vendor_id} • PO: {invoice.po_id} • {formatDate(invoice.invoice_date)}</p>
        </div>
        <div className="detail-badges">
          {result && (
            <>
              <span className={`badge ${result.decision === 'AUTO_STAGE' ? 'badge-success' : 'badge-danger'}`}>
                {result.decision === 'AUTO_STAGE' ? 'Auto-Staged' : 'Escalated'}
              </span>
              <span className={`badge ${result.autonomy_mode === 'L0_AUTO' ? 'badge-info' : 'badge-warning'}`}>
                {result.autonomy_mode === 'L0_AUTO' ? 'L0 Auto' : 'L1 Escalate'}
              </span>
            </>
          )}
        </div>
      </header>

      <div className="detail-grid">
        {/* Line Items */}
        <section className="card">
          <h2>Line Items</h2>
          <div className="line-items-table">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Description</th>
                  <th>Qty Billed</th>
                  <th>Unit Price</th>
                  <th className="align-right">Line Total</th>
                </tr>
              </thead>
              <tbody>
                {invoice.line_items.map((li, i) => (
                  <tr key={i}>
                    <td>{li.sku}</td>
                    <td>{li.description}</td>
                    <td>{li.qty_billed}</td>
                    <td>{formatCurrency(invoice.currency, li.unit_price)}</td>
                    <td className="align-right">{formatCurrency(invoice.currency, (li.qty_billed || 0) * li.unit_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="detail-total">
            Total: <strong>{formatCurrency(invoice.currency, amount)}</strong>
          </div>
        </section>

        {/* Reconciliation Result */}
        {result && (
          <section className="card">
            <h2>Reconciliation Result</h2>
            <p className="summary-memo">{result.summary_memo}</p>

            {result.violations.length > 0 && (
              <div className="violations">
                <h3>Violations</h3>
                <ul>
                  {result.violations.map((v, i) => (
                    <li key={i}><strong>{v.rule}:</strong> {v.message}</li>
                  ))}
                </ul>
              </div>
            )}

            {Object.keys(result.redacted_metadata).length > 0 && (
              <div className="redacted-meta">
                <h3>Redacted Metadata</h3>
                <dl>
                  {Object.entries(result.redacted_metadata).map(([k, v]) => (
                    <div key={k}><dt>{k}</dt><dd><code>{v}</code></dd></div>
                  ))}
                </dl>
              </div>
            )}
          </section>
        )}

        {/* Invoice Metadata */}
        <section className="card">
          <h2>Invoice Details</h2>
          <dl className="detail-list">
            <div><dt>Invoice ID</dt><dd>{invoice.invoice_id}</dd></div>
            <div><dt>PO ID</dt><dd>{invoice.po_id}</dd></div>
            <div><dt>Vendor ID</dt><dd>{invoice.vendor_id}</dd></div>
            <div><dt>Date</dt><dd>{formatDate(invoice.invoice_date)}</dd></div>
            <div><dt>Payment Terms</dt><dd>{invoice.payment_terms}</dd></div>
            <div><dt>Currency</dt><dd>{invoice.currency}</dd></div>
            <div><dt>Total Amount</dt><dd>{formatCurrency(invoice.currency, amount)}</dd></div>
            <div><dt>Line Items</dt><dd>{invoice.line_items.length}</dd></div>
          </dl>

          {Object.keys(invoice.metadata).length > 0 && (
            <>
              <h3>Metadata</h3>
              <dl className="detail-list">
                {Object.entries(invoice.metadata).map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd><code>{v}</code></dd></div>
                ))}
              </dl>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatCurrency(currency: Currency, amount: number): string {
  const symbols: Record<Currency, string> = { INR: '₹', USD: '$', EUR: '€' };
  return `${symbols[currency] || currency} ${amount.toLocaleString()}`;
}