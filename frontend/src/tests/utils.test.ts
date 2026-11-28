/**
 * Tests for utility functions.
 */

import { formatCurrency, formatDate, formatRuleName, getPriority } from '@/utils/formatters';
import type { Violation } from '@/types';

describe('formatters', () => {
  describe('formatCurrency', () => {
    it('formats INR with rupee symbol', () => {
      expect(formatCurrency('INR', 10000)).toBe('₹ 10,000');
    });

    it('formats USD with dollar symbol', () => {
      expect(formatCurrency('USD', 10000)).toBe('$ 10,000');
    });

    it('formats EUR with euro symbol', () => {
      expect(formatCurrency('EUR', 10000)).toBe('€ 10,000');
    });

    it('handles decimal amounts', () => {
      expect(formatCurrency('INR', 10000.50)).toBe('₹ 10,000.50');
    });

    it('handles zero', () => {
      expect(formatCurrency('INR', 0)).toBe('₹ 0');
    });
  });

  describe('formatDate', () => {
    it('formats ISO date string', () => {
      expect(formatDate('2024-01-15')).toMatch(/Jan 15, 2024/);
    });

    it('formats different months', () => {
      expect(formatDate('2024-12-25')).toMatch(/Dec 25, 2024/);
    });
  });

  describe('formatRuleName', () => {
    it('formats known rule names', () => {
      expect(formatRuleName('po_existence_state')).toBe('PO Existence & State');
      expect(formatRuleName('vendor_autonomy_flag')).toBe('Vendor Autonomy Flag');
      expect(formatRuleName('line_item_qty_match')).toBe('Line-Item & Qty Match');
      expect(formatRuleName('unit_price_variance')).toBe('Unit-Price Variance');
      expect(formatRuleName('terms_currency_match')).toBe('Terms & Currency Match');
      expect(formatRuleName('financial_spend_cap')).toBe('Financial Spend Cap');
    });

    it('returns original for unknown rules', () => {
      expect(formatRuleName('unknown_rule')).toBe('unknown_rule');
    });
  });

  describe('getPriority', () => {
    const highPriorityViolations: Violation[] = [
      { rule: 'financial_spend_cap', message: 'Spend cap exceeded' },
    ];

    const mediumPriorityViolations: Violation[] = [
      { rule: 'unit_price_variance', message: 'Price variance' },
    ];

    const lowPriorityViolations: Violation[] = [
      { rule: 'terms_currency_match', message: 'Terms mismatch' },
    ];

    it('returns high for financial_spend_cap', () => {
      expect(getPriority(highPriorityViolations)).toBe('high');
    });

    it('returns high for po_existence_state', () => {
      expect(getPriority([{ rule: 'po_existence_state', message: 'PO closed' }])).toBe('high');
    });

    it('returns medium for unit_price_variance', () => {
      expect(getPriority(mediumPriorityViolations)).toBe('medium');
    });

    it('returns medium for line_item_qty_match', () => {
      expect(getPriority([{ rule: 'line_item_qty_match', message: 'Qty mismatch' }])).toBe('medium');
    });

    it('returns low for other rules', () => {
      expect(getPriority(lowPriorityViolations)).toBe('low');
    });

    it('returns high when mixed with high priority', () => {
      const mixed: Violation[] = [
        { rule: 'terms_currency_match', message: 'Terms mismatch' },
        { rule: 'financial_spend_cap', message: 'Spend cap exceeded' },
      ];
      expect(getPriority(mixed)).toBe('high');
    });

    it('returns medium when mixed with medium priority', () => {
      const mixed: Violation[] = [
        { rule: 'terms_currency_match', message: 'Terms mismatch' },
        { rule: 'unit_price_variance', message: 'Price variance' },
      ];
      expect(getPriority(mixed)).toBe('medium');
    });
  });
});