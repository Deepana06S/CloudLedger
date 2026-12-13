export const ALLOWED_BUDGET_DIMENSIONS = new Set([
  'all',
  'provider',
  'service',
  'team',
  'project',
  'environment'
]);

export function buildScopeMatch(scope) {
  if (!scope || scope.dimension === 'all') {
    return {};
  }
  if (!ALLOWED_BUDGET_DIMENSIONS.has(scope.dimension)) {
    throw new Error(`Unsupported budget scope dimension: ${scope.dimension}`);
  }
  return { [scope.dimension]: scope.value };
}

export function matchesBudgetScope(record, scope) {
  if (!scope || scope.dimension === 'all') {
    return true;
  }
  if (!ALLOWED_BUDGET_DIMENSIONS.has(scope.dimension)) {
    return false;
  }
  return record[scope.dimension] === scope.value;
}

/**
 * Evaluate a monthly budget against actual minor-unit expenditure.
 * Returns utilization percentage and crossed threshold alert descriptors.
 */
export function evaluateBudget({ budget, actualMinor, periodKey }) {
  const limitMinor = budget.limitMinor;
  if (!Number.isInteger(limitMinor) || limitMinor <= 0) {
    throw new Error('Budget limitMinor must be a positive integer');
  }
  if (!Number.isInteger(actualMinor)) {
    throw new Error('actualMinor must be an integer');
  }

  const utilizationPct =
    actualMinor <= 0 ? 0 : Number(((actualMinor * 100) / limitMinor).toFixed(1));

  const thresholds = [...new Set(budget.thresholds || [50, 80, 100])].sort((a, b) => a - b);
  const crossedThresholds = [];
  const alerts = [];

  for (const threshold of thresholds) {
    if (actualMinor * 100 >= limitMinor * threshold) {
      crossedThresholds.push(threshold);
      const severity = threshold >= 100 ? 'critical' : threshold >= 80 ? 'warning' : 'info';
      alerts.push({
        type: 'budget_threshold',
        severity,
        budgetId: String(budget._id || budget.id),
        periodKey,
        threshold,
        dedupeKey: `budget_threshold:${String(budget._id || budget.id)}:${periodKey}:${threshold}`,
        title: `${budget.name} reached ${threshold}% of monthly budget`,
        message: `Budget "${budget.name}" has reached ${utilizationPct}% utilization (${threshold}% threshold) for ${periodKey}.`,
        details: {
          budgetName: budget.name,
          scope: budget.scope,
          actualMinor,
          limitMinor,
          utilizationPct,
          threshold
        }
      });
    }
  }

  return {
    actualMinor,
    limitMinor,
    utilizationPct,
    crossedThresholds,
    alerts
  };
}
