import { getMonthBounds, toIsoDateString } from './dateRanges.js';

/**
 * Transparent run-rate monthly expenditure forecast using integer minor units.
 *
 * Assumptions:
 * 1. When current-month daily actuals exist, projects full-month spend linearly from
 *    month-to-date daily run-rate: round(mtdMinor * daysInMonth / elapsedDays).
 * 2. When no elapsed days have occurred yet (or elapsedDays is 0), uses trailing daily
 *    average across available sample days if provided.
 * 3. Forecast is a statistical estimate assuming steady daily usage, not a guaranteed bill.
 */
export function forecastMonthlySpend({ dailyTotals = [], periodKey, asOfDate = new Date() }) {
  const { daysInMonth } = getMonthBounds(periodKey);
  const monthPrefix = `${periodKey}-`;

  const monthRecords = dailyTotals.filter((d) => String(d.date).startsWith(monthPrefix));
  let mtdMinor = 0;
  for (const entry of monthRecords) {
    mtdMinor += entry.amountMinor;
  }

  const asOfIso = toIsoDateString(asOfDate);
  let elapsedDays = 0;
  if (asOfIso.startsWith(monthPrefix)) {
    elapsedDays = Number(asOfIso.slice(8, 10));
  } else if (asOfIso > `${periodKey}-${String(daysInMonth).padStart(2, '0')}`) {
    elapsedDays = daysInMonth;
  }

  if (monthRecords.length === 0 && dailyTotals.length === 0) {
    return {
      periodKey,
      actualMinor: 0,
      projectedMinor: 0,
      averageDailyMinor: 0,
      elapsedDays,
      daysInMonth,
      sampleDays: 0,
      confidence: 'low',
      method: 'mtd_linear_run_rate',
      disclaimer:
        'Estimate only based on historical daily spend; insufficient data is currently available.'
    };
  }

  let averageDailyMinor = 0;
  let projectedMinor = 0;
  let sampleDays = monthRecords.length;

  if (elapsedDays > 0 && monthRecords.length > 0) {
    // Use the greater of calendar elapsed days or latest day index recorded in month
    const maxDayInMonth = monthRecords.reduce((max, item) => {
      const dayNum = Number(String(item.date).slice(8, 10));
      return dayNum > max ? dayNum : max;
    }, 0);
    const activeElapsed = Math.max(elapsedDays, maxDayInMonth);
    averageDailyMinor = Math.round(mtdMinor / activeElapsed);
    projectedMinor = Math.round((mtdMinor * daysInMonth) / activeElapsed);
    elapsedDays = activeElapsed;
  } else {
    const trailingSum = dailyTotals.reduce((sum, item) => sum + item.amountMinor, 0);
    sampleDays = dailyTotals.length;
    averageDailyMinor = Math.round(trailingSum / sampleDays);
    projectedMinor = averageDailyMinor * daysInMonth;
  }

  const confidence = sampleDays >= 14 ? 'high' : sampleDays >= 5 ? 'medium' : 'low';

  return {
    periodKey,
    actualMinor: mtdMinor,
    projectedMinor: Math.max(0, projectedMinor),
    averageDailyMinor,
    elapsedDays,
    daysInMonth,
    sampleDays,
    confidence,
    method: 'mtd_linear_run_rate',
    disclaimer:
      'Estimate based on recent daily spending run-rate; actual end-of-month charges may vary.'
  };
}

export function evaluateBudgetForecast({ budget, forecast, periodKey }) {
  if (!forecast || forecast.sampleDays < 3) {
    return null;
  }
  if (forecast.projectedMinor <= budget.limitMinor) {
    return null;
  }

  const projectedPct = Number(((forecast.projectedMinor * 100) / budget.limitMinor).toFixed(1));
  const budgetId = String(budget._id || budget.id);

  return {
    type: 'budget_forecast',
    severity: projectedPct >= 120 ? 'critical' : 'warning',
    budgetId,
    periodKey,
    dedupeKey: `budget_forecast:${budgetId}:${periodKey}`,
    title: `Projected overrun for ${budget.name}`,
    message: `At the current daily run-rate, "${budget.name}" is estimated to reach ${projectedPct}% of its monthly limit in ${periodKey}.`,
    details: {
      budgetName: budget.name,
      scope: budget.scope,
      actualMinor: forecast.actualMinor,
      projectedMinor: forecast.projectedMinor,
      limitMinor: budget.limitMinor,
      projectedPct,
      confidence: forecast.confidence,
      sampleDays: forecast.sampleDays
    }
  };
}
