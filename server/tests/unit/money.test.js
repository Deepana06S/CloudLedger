import { describe, expect, it } from 'vitest';
import {
  formatMinorToDecimalString,
  getCurrencyMinorDigits,
  parseMoneyToMinor,
  sumMinor
} from '../../src/domain/money.js';

describe('money domain module', () => {
  it('parses decimal amounts using pure string arithmetic without float drift', () => {
    expect(parseMoneyToMinor('12.34')).toBe(1234);
    expect(parseMoneyToMinor('0.10')).toBe(10);
    expect(parseMoneyToMinor('$1,234.56')).toBe(123456);
    expect(parseMoneyToMinor('USD 99.99')).toBe(9999);
    expect(parseMoneyToMinor('12.344')).toBe(1234);
    expect(parseMoneyToMinor('12.345')).toBe(1235);
    expect(parseMoneyToMinor('19.995')).toBe(2000);
  });

  it('handles negative credits and accounting parentheses', () => {
    expect(parseMoneyToMinor('-12.30')).toBe(-1230);
    expect(parseMoneyToMinor('-$45.67')).toBe(-4567);
    expect(parseMoneyToMinor('$-45.67')).toBe(-4567);
    expect(parseMoneyToMinor('(12.30)')).toBe(-1230);
    expect(parseMoneyToMinor('($1,000.05)')).toBe(-100005);
    expect(parseMoneyToMinor('-0.00')).toBe(0);
  });

  it('handles zero-decimal and three-decimal currencies', () => {
    expect(getCurrencyMinorDigits('JPY')).toBe(0);
    expect(getCurrencyMinorDigits('BHD')).toBe(3);
    expect(parseMoneyToMinor('1500', 'JPY')).toBe(1500);
    expect(parseMoneyToMinor('12.345', 'BHD')).toBe(12345);
    expect(formatMinorToDecimalString(1500, 'JPY')).toBe('1500');
    expect(formatMinorToDecimalString(-1230, 'USD')).toBe('-12.30');
    expect(formatMinorToDecimalString(5, 'USD')).toBe('0.05');
  });

  it('rejects European decimal commas, missing costs, and malformed inputs', () => {
    expect(() => parseMoneyToMinor('')).toThrow(/Missing cost/);
    expect(() => parseMoneyToMinor('12,34')).toThrow(/European decimal comma/);
    expect(() => parseMoneyToMinor('1.234,56')).toThrow(/European decimal comma/);
    expect(() => parseMoneyToMinor('abc')).toThrow(/Invalid cost/);
    expect(() => parseMoneyToMinor('1,23.45')).toThrow(/Invalid cost/);
  });

  it('sums integer minor units strictly', () => {
    expect(sumMinor([100, 250, -50])).toBe(300);
    expect(() => sumMinor([10.5])).toThrow(/integer/);
  });
});
