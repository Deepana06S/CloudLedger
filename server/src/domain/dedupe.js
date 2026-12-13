import crypto from 'node:crypto';
import { toIsoDateString } from './dateRanges.js';

function cleanStr(val) {
  if (val === undefined || val === null) return '';
  return String(val).trim();
}

export function normalizeDedupeIdentity(record) {
  const sortedTags = Object.entries(record.tags || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => [k, cleanStr(v)]);

  return {
    workspaceId: cleanStr(record.workspaceId),
    usageDate: toIsoDateString(record.usageDate),
    provider: cleanStr(record.provider || 'other').toLowerCase(),
    account: cleanStr(record.account),
    region: cleanStr(record.region),
    service: cleanStr(record.service),
    resourceId: cleanStr(record.resourceId),
    description: cleanStr(record.description),
    team: cleanStr(record.team),
    project: cleanStr(record.project),
    environment: cleanStr(record.environment),
    tags: sortedTags,
    amountMinor: record.amountMinor
  };
}

export function computeBaseHash(record) {
  const canonical = JSON.stringify(normalizeDedupeIdentity(record));
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function computeDedupeHash(record, occurrenceIndex = 0) {
  const baseHash = computeBaseHash(record);
  return crypto.createHash('sha256').update(`${baseHash}#${occurrenceIndex}`).digest('hex');
}

export function createOccurrenceTracker() {
  const counts = new Map();

  return function nextDedupeHash(record) {
    const baseHash = computeBaseHash(record);
    const occurrenceIndex = counts.get(baseHash) || 0;
    counts.set(baseHash, occurrenceIndex + 1);
    return crypto.createHash('sha256').update(`${baseHash}#${occurrenceIndex}`).digest('hex');
  };
}
