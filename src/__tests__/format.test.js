import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, statusTone, validateTransfer } from '../format.js';

describe('formatMoney', () => {
  it('formats INR with Indian digit grouping', () => {
    expect(formatMoney(1234567.5)).toBe('₹12,34,567.50');
  });
  it('returns a dash for missing or invalid values', () => {
    expect(formatMoney(null)).toBe('-');
    expect(formatMoney('abc')).toBe('-');
  });
});

describe('formatDate', () => {
  it('renders ISO dates', () => {
    expect(formatDate('2024-03-05T10:00:00Z')).toBe('2024-03-05');
    expect(formatDate(undefined)).toBe('-');
  });
});

describe('statusTone', () => {
  it('maps business states to badge tones', () => {
    expect(statusTone('SUCCESS')).toBe('good');
    expect(statusTone('pending')).toBe('warn');
    expect(statusTone('FAILED')).toBe('bad');
    expect(statusTone('SOMETHING')).toBe('neutral');
  });
});

describe('validateTransfer', () => {
  it('accepts a valid request', () => {
    expect(validateTransfer({ fromAccountId: 'ACC000000001', toAccountId: 'ACC000000002', amount: '1500.50' }))
      .toEqual({});
  });
  it('rejects bad account IDs, same accounts and bad amounts', () => {
    expect(validateTransfer({ fromAccountId: 'X', toAccountId: 'ACC000000002', amount: '1' }).fromAccountId).toBeDefined();
    expect(validateTransfer({ fromAccountId: 'ACC000000001', toAccountId: 'ACC000000001', amount: '1' }).toAccountId)
      .toMatch(/differ/);
    expect(validateTransfer({ fromAccountId: 'ACC000000001', toAccountId: 'ACC000000002', amount: '-1' }).amount)
      .toBeDefined();
    expect(validateTransfer({ fromAccountId: 'ACC000000001', toAccountId: 'ACC000000002', amount: '1.234' }).amount)
      .toMatch(/two decimal/);
  });
});
