import { describe, expect, it } from 'vitest';
import { evaluateBudget, matchesBudgetScope } from '../../src/domain/budgetEval.js';

describe('budgetEval domain module', () => {
  const budget = {
    id: 'b-1',
    name: 'Platform Monthly Budget',
    scope: { dimension: 'team', value: 'platform' },
    limitMinor: 100000,
    thresholds: [50, 80, 100]
  };

  it('matches budget scopes accurately', () => {
    expect(matchesBudgetScope({ team: 'platform' }, budget.scope)).toBe(true);
    expect(matchesBudgetScope({ team: 'data' }, budget.scope)).toBe(false);
    expect(matchesBudgetScope({ service: 'S3' }, { dimension: 'all' })).toBe(true);
  });

  it('evaluates multiple thresholds and generates deduplicated alerts', () => {
    const res = evaluateBudget({
      budget,
      actualMinor: 85000,
      periodKey: '2026-12'
    });

    expect(res.utilizationPct).toBe(85);
    expect(res.crossedThresholds).toEqual([50, 80]);
    expect(res.alerts).toHaveLength(2);
    expect(res.alerts[0].severity).toBe('info');
    expect(res.alerts[0].dedupeKey).toBe('budget_threshold:b-1:2026-12:50');
    expect(res.alerts[1].severity).toBe('warning');
    expect(res.alerts[1].dedupeKey).toBe('budget_threshold:b-1:2026-12:80');
  });

  it('marks 100% or higher crossing as critical', () => {
    const res = evaluateBudget({
      budget,
      actualMinor: 120000,
      periodKey: '2026-12'
    });

    expect(res.crossedThresholds).toEqual([50, 80, 100]);
    expect(res.alerts[2].severity).toBe('critical');
  });
});
