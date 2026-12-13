function makeUtcDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Parse supported date formats (ISO date, ISO datetime, MM/DD/YYYY, or DD/MM/YYYY when configured)
 * and normalize to UTC midnight.
 */
export function parseUsageDate(raw, dateFormat = 'auto') {
  if (raw === null || raw === undefined) {
    throw new Error('Missing date');
  }

  const str = String(raw).trim();
  if (!str) {
    throw new Error('Missing date');
  }

  // ISO date or ISO datetime starting with YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(str);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    // If timezone offset or Z is included in an ISO datetime, parse UTC calendar date from instant
    if (str.length > 10 && (str.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(str))) {
      const parsedInstant = new Date(str);
      if (Number.isNaN(parsedInstant.getTime())) {
        throw new Error('Invalid date');
      }
      return toUtcMidnight(parsedInstant);
    }
    const utcDate = makeUtcDate(year, month, day);
    if (!utcDate) {
      throw new Error('Invalid date');
    }
    return utcDate;
  }

  // Slash date MM/DD/YYYY or DD/MM/YYYY
  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str);
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);

    const useDayFirst = dateFormat === 'DD/MM/YYYY';
    const month = useDayFirst ? second : first;
    const day = useDayFirst ? first : second;

    const utcDate = makeUtcDate(year, month, day);
    if (!utcDate) {
      throw new Error('Invalid date');
    }
    return utcDate;
  }

  throw new Error('Invalid date');
}

export function toUtcMidnight(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date');
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

export function toIsoDateString(date) {
  const d = toUtcMidnight(date);
  return d.toISOString().slice(0, 10);
}

export function getMonthKey(date) {
  return toIsoDateString(date).slice(0, 7);
}

export function getMonthBounds(periodKey) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(periodKey));
  if (!match) {
    throw new Error(`Invalid periodKey: ${periodKey}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new Error(`Invalid periodKey month: ${periodKey}`);
  }

  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const endExclusive = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const daysInMonth = Math.round((endExclusive.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));

  return { start, endExclusive, daysInMonth };
}

export function getPreviousMonthKey(periodKey) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(periodKey));
  if (!match) {
    throw new Error(`Invalid periodKey: ${periodKey}`);
  }
  let year = Number(match[1]);
  let month = Number(match[2]) - 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function listMonthKeysInRange(fromDate, toDate) {
  if (!fromDate || !toDate) return [];
  const start = getMonthBounds(getMonthKey(fromDate)).start;
  const endKey = getMonthKey(toDate);

  const keys = [];
  let cursor = start;
  while (true) {
    const key = getMonthKey(cursor);
    keys.push(key);
    if (key >= endKey) break;
    cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
  }
  return keys;
}

export function buildUtcDateFilter({ from, to } = {}) {
  const range = {};
  if (from) {
    range.$gte = parseUsageDate(from);
  }
  if (to) {
    const toDate = parseUsageDate(to);
    const endExclusive = new Date(toDate.getTime() + 24 * 60 * 60 * 1000);
    range.$lt = endExclusive;
  }
  return Object.keys(range).length > 0 ? range : null;
}
