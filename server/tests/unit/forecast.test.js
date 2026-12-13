import { describe, expect, it } from 'vitest';
import { evaluateBudgetForecast, forecastMonthlySpend } from '../../src/domain/forecast.js';

describe('forecast domain module', () => {
  it('projects monthly spend linearly from month-to-date daily run rate', () => {
    const dailyTotals = Array.from({ length: 10 }, (_, idx) => ({
      date: `2026-12-${String(idx + 1).padStart(2, '0')}`,
      amountMinor: 10000
    }));

    const forecast = forecastMonthlySpend({
      dailyTotals,
      periodKey: '2026-12',
      asOfDate: new Date('2026-12-10T00:00:00Z')
    });

    expect(forecast.actualMinor).toBe(100000);
    expect(forecast.averageDailyMinor).toBe(10000);
    expect(forecast.projectedMinor).toBe(310000);
    expect(forecast.confidence).toBe('medium');
    expect(forecast.disclaimer).toMatch(/Estimate/);
  });

  it('handles missing historical data gracefully', () => {
    const forecast = forecastMonthlySpend({
      dailyTotals: [],
      periodKey: '2026-12',
      asOfDate: new Date('2026-12-05T00:00:00Z')
    });

    expect(forecast.actualMinor).toBe(0);
    expect(forecast.projectedMinor).toBe(0);
    expect(forecast.confidence).toBe('low');
    expect(forecast.sampleDays).toBe(0);
  });

  it('generates forecast overrun alert only when projected spend exceeds budget with enough samples', () => {
    const alert = evaluateBudgetForecast({
      budget: { id: 'b-1', name: 'Prod AWS', scope: { dimension: 'all' }, limitMinor: 250000 },
      forecast: {
        actualMinor: 100000,
        projectedMinor: 310000,
        sampleDays: 10,
        confidence: 'medium'
      },
      periodKey: '2026-12'
    });

    expect(alert).not.toBeNull();
    expect(alert.type).toBe('budget_forecast');
    expect(alert.severity).toBe('critical');
    expect(alert.dedupeKey).toBe('budget_forecast:b-1:2026-12');

    const tooFewSamples = evaluateBudgetForecast({
      budget: { id: 'b-1', name: 'Prod AWS', scope: { dimension: 'all' }, limitMinor: 250000 },
      forecast: { actualMinor: 50000, projectedMinor: 400000, sampleDays: 2, confidence: 'low' },
      periodKey: '2026-12'
    });
    expect(tooFewSamples).toBeNull();
  });
});
