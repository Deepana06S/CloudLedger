const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND']);
const THREE_DECIMAL_CURRENCIES = new Set(['BHD', 'JOD', 'KWD', 'OMR', 'TND']);

export function getCurrencyDigits(currency = 'USD') {
  const code = String(currency || 'USD').toUpperCase();
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 3;
  return 2;
}

export function formatMoney(amountMinor, currency = 'USD') {
  const safeMinor = Number.isInteger(amountMinor) ? amountMinor : 0;
  const digits = getCurrencyDigits(currency);
  const divisor = 10 ** digits;
  const major = safeMinor / divisor;

  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: String(currency || 'USD').toUpperCase(),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(major);
}

/**
 * Convert a positive decimal string (e.g. "1250.50") to integer minor units
 * using string arithmetic (no parseFloat).
 */
export function decimalInputToMinor(raw, currency = 'USD') {
  const str = String(raw || '').trim().replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(str)) {
    return null;
  }

  const digits = getCurrencyDigits(currency);
  const [whole, frac = ''] = str.split('.');
  if (frac.length > digits) {
    return null;
  }

  const paddedFrac = frac.padEnd(digits, '0');
  const combined = `${whole}${digits > 0 ? paddedFrac : ''}`;
  const value = Number(combined);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function minorToInputString(amountMinor, currency = 'USD') {
  if (!Number.isInteger(amountMinor)) return '';
  const digits = getCurrencyDigits(currency);
  if (digits === 0) return String(amountMinor);
  const str = String(Math.abs(amountMinor)).padStart(digits + 1, '0');
  const idx = str.length - digits;
  return `${amountMinor < 0 ? '-' : ''}${str.slice(0, idx)}.${str.slice(idx)}`;
}
