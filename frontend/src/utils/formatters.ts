/**
 * Utility formatters used across the application.
 */

import type { Currency, Violation } from '@/types';

/**
 * Format currency amount with appropriate symbol.
 */
export function formatCurrency(currency: Currency, amount: number): string {
  const symbols: Record<Currency, string> = {
    INR: '₹',
    USD: '$',
    EUR: '€',
  };

  const symbol = symbols[currency] || currency;
  const formatted = amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return `${symbol} ${formatted}`;
}

/**
 * Format ISO date string for display.
 */
export function formatDate(dateStr: string, options?: Intl.DateTimeFormatOptions): string {
  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  };

  return new Date(dateStr).toLocaleDateString('en-US', options || defaultOptions);
}

/**
 * Format rule name for display.
 */
export function formatRuleName(rule: string): string {
  const labels: Record<string, string> = {
    po_existence_state: 'PO Existence & State',
    vendor_autonomy_flag: 'Vendor Autonomy Flag',
    line_item_qty_match: 'Line-Item & Qty Match',
    unit_price_variance: 'Unit-Price Variance',
    terms_currency_match: 'Terms & Currency Match',
    financial_spend_cap: 'Financial Spend Cap',
  };

  return labels[rule] || rule;
}

/**
 * Determine priority level from violations.
 */
export function getPriority(violations: Violation[]): 'high' | 'medium' | 'low' {
  const highPriorityRules = new Set([
    'financial_spend_cap',
    'po_existence_state',
  ]);

  const mediumPriorityRules = new Set([
    'unit_price_variance',
    'line_item_qty_match',
  ]);

  for (const v of violations) {
    if (highPriorityRules.has(v.rule)) return 'high';
  }

  for (const v of violations) {
    if (mediumPriorityRules.has(v.rule)) return 'medium';
  }

  return 'low';
}

/**
 * Format number with thousand separators.
 */
export function formatNumber(num: number): string {
  return num.toLocaleString();
}

/**
 * Truncate string with ellipsis.
 */
export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
}

/**
 * Generate initials from name.
 */
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(part => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}