import { describe, it, expect } from 'vitest';
import {
    formatCurrency,
    formatMultiCurrencyTotals,
    formatMonetaryNumber,
    parseCurrencyInput,
    formatStatusLabel,
    getStatusBadgeClass,
    isOverdue,
    formatFileSize,
    getCurrencySymbol
} from './formatters.ts';

describe('formatters utilities', () => {
    it('always formats currency with two decimal places (cents)', () => {
        expect(formatCurrency(0)).toBe('$0.00');
        expect(formatCurrency(1250)).toBe('$1,250.00');
        expect(formatCurrency(49.5)).toBe('$49.50');
        expect(formatCurrency(null)).toBe('$0.00');
    });

    it('formats monetary numbers without currency symbol but with cents', () => {
        expect(formatMonetaryNumber(0)).toBe('0.00');
        expect(formatMonetaryNumber(1500.75)).toBe('1,500.75');
    });

    it('parses formatted currency strings safely', () => {
        expect(parseCurrencyInput('$1,250.50')).toBe(1250.5);
        expect(parseCurrencyInput('500')).toBe(500);
        expect(parseCurrencyInput('-100')).toBe(0);
        expect(parseCurrencyInput('invalid')).toBe(0);
    });

    it('formats status labels and badge classes correctly', () => {
        expect(formatStatusLabel('InProgress')).toBe('In Progress');
        expect(formatStatusLabel('Open')).toBe('Open');
        expect(getStatusBadgeClass('Won')).toBe('badge-success');
        expect(getStatusBadgeClass('Urgent')).toBe('badge-danger');
        expect(getStatusBadgeClass('Proposal')).toBe('badge-warning');
        expect(getStatusBadgeClass('Lead')).toBe('badge-primary');
    });

    it('detects overdue dates only when not completed', () => {
        expect(isOverdue('2020-01-01', false)).toBe(true);
        expect(isOverdue('2020-01-01', true)).toBe(false);
        expect(isOverdue('2099-12-31', false)).toBe(false);
        expect(isOverdue(null, false)).toBe(false);
    });

    it('supports multi-currency formatting and symbols', () => {
        expect(getCurrencySymbol('USD')).toBe('$');
        expect(getCurrencySymbol('BRL')).toBe('R$');
        expect(getCurrencySymbol('EUR')).toBe('€');
        expect(formatCurrency(1250.5, 'EUR')).toContain('1,250.50');
        expect(formatCurrency(99.9, 'BRL')).toContain('99.90');
        expect(formatMultiCurrencyTotals([
            { value: 100, currency: 'USD' },
            { value: 50, currency: 'USD' },
            { value: 200, currency: 'EUR' }
        ])).toBe('$150.00 + €200.00');
    });

    it('formats file sizes into human-readable labels', () => {
        expect(formatFileSize(512)).toBe('512 B');
        expect(formatFileSize(2048)).toBe('2.0 KB');
        expect(formatFileSize(2 * 1024 * 1024)).toBe('2.00 MB');
    });
});
