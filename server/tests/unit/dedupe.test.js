import { describe, expect, it } from 'vitest';
import {
  computeBaseHash,
  computeDedupeHash,
  createOccurrenceTracker
} from '../../src/domain/dedupe.js';

describe('dedupe domain module', () => {
  const sampleRecord = {
    workspaceId: 'ws-1',
    usageDate: new Date('2026-12-01T00:00:00.000Z'),
    provider: 'aws',
    account: '111122223333',
    region: 'us-east-1',
    service: 'AmazonEC2',
    resourceId: 'i-1234',
    description: 't3.medium instance',
    team: 'platform',
    project: 'core-api',
    environment: 'prod',
    tags: { b: '2', a: '1' },
    amountMinor: 1500
  };

  it('generates identical base hash regardless of tag key insertion order', () => {
    const reordered = { ...sampleRecord, tags: { a: '1', b: '2' } };
    expect(computeBaseHash(sampleRecord)).toBe(computeBaseHash(reordered));
    expect(computeDedupeHash(sampleRecord, 0)).toBe(computeDedupeHash(reordered, 0));
  });

  it('assigns distinct hashes to repeated identical rows within a single file', () => {
    const tracker = createOccurrenceTracker();
    const h1 = tracker(sampleRecord);
    const h2 = tracker(sampleRecord);
    const h3 = tracker(sampleRecord);

    expect(h1).not.toBe(h2);
    expect(h2).not.toBe(h3);
    expect(h1).toHaveLength(64);
  });

  it('produces the exact same hashes on re-import of an identical file', () => {
    const trackerRun1 = createOccurrenceTracker();
    const trackerRun2 = createOccurrenceTracker();

    const run1 = [trackerRun1(sampleRecord), trackerRun1(sampleRecord)];
    const run2 = [trackerRun2(sampleRecord), trackerRun2(sampleRecord)];

    expect(run1).toEqual(run2);
  });

  it('isolates hashes across workspaces', () => {
    const otherWorkspace = { ...sampleRecord, workspaceId: 'ws-2' };
    expect(computeDedupeHash(sampleRecord, 0)).not.toBe(computeDedupeHash(otherWorkspace, 0));
  });
});
