import { describe, expect, it } from 'vitest';
import {
  buildUtcDateFilter,
  getMonthBounds,
  getMonthKey,
  getPreviousMonthKey,
  listMonthKeysInRange,
  parseUsageDate,
  toIsoDateString
} from '../../src/domain/dateRanges.js';

describe('dateRanges domain module', () => {
  it('normalizes ISO dates, ISO datetimes, and slash dates to UTC midnight', () => {
    expect(toIsoDateString(parseUsageDate('2026-12-05'))).toBe('2026-12-05');
    expect(parseUsageDate('2026-12-05').toISOString()).toBe('2026-12-05T00:00:00.000Z');
    expect(toIsoDateString(parseUsageDate('2026-12-05T23:45:00Z'))).toBe('2026-12-05');
    expect(toIsoDateString(parseUsageDate('12/05/2026', 'MM/DD/YYYY'))).toBe('2026-12-05');
    expect(toIsoDateString(parseUsageDate('05/12/2026', 'DD/MM/YYYY'))).toBe('2026-12-05');
  });

  it('rejects invalid calendar dates', () => {
    expect(() => parseUsageDate('')).toThrow(/Missing date/);
    expect(() => parseUsageDate('2026-02-30')).toThrow(/Invalid date/);
    expect(() => parseUsageDate('13/25/2026', 'MM/DD/YYYY')).toThrow(/Invalid date/);
    expect(() => parseUsageDate('not-a-date')).toThrow(/Invalid date/);
  });

  it('computes month boundaries and previous month keys across year rollovers', () => {
    const dec = getMonthBounds('2026-12');
    expect(dec.start.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(dec.endExclusive.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(dec.daysInMonth).toBe(31);

    const febLeap = getMonthBounds('2024-02');
    expect(febLeap.daysInMonth).toBe(29);

    expect(getPreviousMonthKey('2026-01')).toBe('2025-12');
    expect(getMonthKey(new Date('2026-07-15T10:00:00Z'))).toBe('2026-07');
  });

  it('lists all months in a range and builds inclusive UTC date filters', () => {
    const keys = listMonthKeysInRange(parseUsageDate('2026-11-15'), parseUsageDate('2027-01-02'));
    expect(keys).toEqual(['2026-11', '2026-12', '2027-01']);

    const filter = buildUtcDateFilter({ from: '2026-12-01', to: '2026-12-31' });
    expect(filter.$gte.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(filter.$lt.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});
