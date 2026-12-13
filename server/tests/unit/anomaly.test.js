import { describe, expect, it } from 'vitest';
import { detectDailyAnomalies } from '../../src/domain/anomaly.js';

describe('anomaly domain module', () => {
  it('returns no anomalies when history has insufficient days', () => {
    const shortHistory = [
      { date: '2026-12-01', amountMinor: 10000 },
      { date: '2026-12-02', amountMinor: 50000 }
    ];
    expect(detectDailyAnomalies({ dailyTotals: shortHistory })).toEqual([]);
  });

  it('ignores normal expenditure fluctuations', () => {
    const steady = Array.from({ length: 12 }, (_, idx) => ({
      date: `2026-12-${String(idx + 1).padStart(2, '0')}`,
      amountMinor: 10000 + (idx % 2 === 0 ? 500 : -500)
    }));
    expect(detectDailyAnomalies({ dailyTotals: steady })).toEqual([]);
  });

  it('detects unusual spikes above historical baseline', () => {
    const series = [
      { date: '2026-12-01', amountMinor: 9800 },
      { date: '2026-12-02', amountMinor: 10200 },
      { date: '2026-12-03', amountMinor: 9900 },
      { date: '2026-12-04', amountMinor: 10100 },
      { date: '2026-12-05', amountMinor: 10000 },
      { date: '2026-12-06', amountMinor: 10300 },
      { date: '2026-12-07', amountMinor: 9700 },
      { date: '2026-12-08', amountMinor: 35000 }
    ];

    const anomalies = detectDailyAnomalies({ dailyTotals: series });
    expect(anomalies).toHaveLength(1);
    expect(anomalies[0].date).toBe('2026-12-08');
    expect(anomalies[0].severity).toBe('critical');
    expect(anomalies[0].dedupeKey).toBe('anomaly:2026-12-08');
  });
});
