const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND']);
const THREE_DECIMAL_CURRENCIES = new Set(['BHD', 'JOD', 'KWD', 'OMR', 'TND']);

export function getCurrencyMinorDigits(currency = 'USD') {
  const code = String(currency || 'USD').toUpperCase();
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 3;
  return 2;
}

const CURRENCY_PREFIX_REGEX = /^(USD|EUR|GBP|INR|AUD|CAD|CHF|JPY|SGD|NZD|[$€£¥₹])\s*/i;
const CURRENCY_SUFFIX_REGEX = /\s*(USD|EUR|GBP|INR|AUD|CAD|CHF|JPY|SGD|NZD|[$€£¥₹])$/i;

/**
 * Parse a decimal money string into integer minor units using pure string arithmetic.
 * Never uses parseFloat. Negative values and accounting parentheses (12.30) represent credits.
 */
export function parseMoneyToMinor(raw, currency = 'USD') {
  if (raw === null || raw === undefined) {
    throw new Error('Missing cost');
  }

  let str = String(raw).trim();
  if (!str) {
    throw new Error('Missing cost');
  }

  let isNegative = false;
  if (str.startsWith('(') && str.endsWith(')')) {
    isNegative = true;
    str = str.slice(1, -1).trim();
  }

  // Strip sign before or after currency symbol (e.g. -$12.30 or $-12.30)
  if (str.startsWith('-')) {
    if (isNegative) {
      throw new Error('Invalid cost: conflicting negative signs');
    }
    isNegative = true;
    str = str.slice(1).trim();
  } else if (str.startsWith('+')) {
    str = str.slice(1).trim();
  }

  str = str.replace(CURRENCY_PREFIX_REGEX, '').replace(CURRENCY_SUFFIX_REGEX, '').trim();

  if (str.startsWith('-')) {
    if (isNegative) {
      throw new Error('Invalid cost: conflicting negative signs');
    }
    isNegative = true;
    str = str.slice(1).trim();
  } else if (str.startsWith('+')) {
    str = str.slice(1).trim();
  }

  if (!str) {
    throw new Error('Invalid cost');
  }

  // Detect European decimal comma formats such as "12,34" or "1.234,56"
  if (/,\d{1,2}$/.test(str) || /^\d{1,3}(\.\d{3})+,\d+$/.test(str)) {
    throw new Error(
      'Invalid cost: European decimal comma format is not supported; use a period (.) as the decimal separator'
    );
  }

  // Validate thousands-separated commas if any commas exist
  if (str.includes(',')) {
    const [intWithCommas, ...rest] = str.split('.');
    if (rest.length > 1 || !/^\d{1,3}(,\d{3})+$/.test(intWithCommas)) {
      throw new Error('Invalid cost: malformed thousands separator');
    }
    str = str.replace(/,/g, '');
  }

  if (!/^\d+(\.\d+)?$/.test(str)) {
    throw new Error('Invalid cost: unrecognized numeric format');
  }

  const [wholePart, fracPart = ''] = str.split('.');
  const minorDigits = getCurrencyMinorDigits(currency);
  const scale = 10n ** BigInt(minorDigits);

  const wholeBig = BigInt(wholePart);
  const paddedFrac = fracPart.padEnd(minorDigits + 1, '0');
  const keptFracStr = minorDigits > 0 ? paddedFrac.slice(0, minorDigits) : '0';
  const roundDigit = Number(paddedFrac[minorDigits] || '0');

  let minorBig = wholeBig * scale + BigInt(keptFracStr);
  if (roundDigit >= 5) {
    minorBig += 1n;
  }

  if (isNegative && minorBig > 0n) {
    minorBig = -minorBig;
  }

  const minorNumber = Number(minorBig);
  if (!Number.isSafeInteger(minorNumber)) {
    throw new Error('Invalid cost: amount exceeds safe integer range');
  }

  return minorNumber;
}

export function formatMinorToDecimalString(amountMinor, currency = 'USD') {
  if (!Number.isInteger(amountMinor)) {
    throw new Error('amountMinor must be an integer');
  }

  const minorDigits = getCurrencyMinorDigits(currency);
  const sign = amountMinor < 0 ? '-' : '';
  const absStr = String(Math.abs(amountMinor));

  if (minorDigits === 0) {
    return `${sign}${absStr}`;
  }

  const padded = absStr.padStart(minorDigits + 1, '0');
  const splitIdx = padded.length - minorDigits;
  return `${sign}${padded.slice(0, splitIdx)}.${padded.slice(splitIdx)}`;
}

export function sumMinor(amounts) {
  let total = 0;
  for (const val of amounts) {
    if (!Number.isInteger(val)) {
      throw new Error('All amounts must be integer minor units');
    }
    total += val;
  }
  return total;
}
