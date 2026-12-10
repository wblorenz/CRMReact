import { describe, it, expect } from 'vitest';
import {
    formatCurrency,
    formatMonetaryNumber,
    parseCurrencyInput,
    formatStatusLabel,
    getStatusBadgeClass,
    isOverdue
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
});
