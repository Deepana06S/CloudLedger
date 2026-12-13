/**
 * Transparent statistical anomaly detector for daily cloud spending.
 * Compares each day against a trailing baseline window (excluding the day itself).
 */
export function detectDailyAnomalies({
  dailyTotals = [],
  minBaselineDays = 7,
  lookbackDays = 21,
  minAmountMinor = 1000
}) {
  if (!Array.isArray(dailyTotals) || dailyTotals.length <= minBaselineDays) {
    return [];
  }

  const sorted = [...dailyTotals].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const anomalies = [];

  for (let i = minBaselineDays; i < sorted.length; i += 1) {
    const current = sorted[i];
    if (!Number.isInteger(current.amountMinor) || current.amountMinor < minAmountMinor) {
      continue;
    }

    const startIdx = Math.max(0, i - lookbackDays);
    const windowSlice = sorted.slice(startIdx, i);
    if (windowSlice.length < minBaselineDays) {
      continue;
    }

    const sum = windowSlice.reduce((acc, item) => acc + item.amountMinor, 0);
    const mean = sum / windowSlice.length;

    // Require at least a 50% increase above baseline average
    if (mean <= 0 || current.amountMinor < mean * 1.5) {
      continue;
    }

    const variance =
      windowSlice.reduce((acc, item) => acc + (item.amountMinor - mean) ** 2, 0) /
      Math.max(1, windowSlice.length - 1);
    const stdDev = Math.sqrt(variance);

    const ratio = Number((current.amountMinor / mean).toFixed(2));
    const zScore = stdDev > 0 ? Number(((current.amountMinor - mean) / stdDev).toFixed(2)) : null;

    const isSpike = stdDev > 0 ? zScore >= 2.0 : ratio >= 2.0;
    if (!isSpike) {
      continue;
    }

    const severity = (zScore !== null && zScore >= 3.0) || ratio >= 2.5 ? 'critical' : 'warning';

    anomalies.push({
      type: 'anomaly',
      severity,
      date: current.date,
      dedupeKey: `anomaly:${current.date}`,
      title: `Unusual daily spend spike on ${current.date}`,
      message: `Daily expenditure on ${current.date} was ${ratio}x the ${windowSlice.length}-day baseline average.`,
      details: {
        date: current.date,
        actualMinor: current.amountMinor,
        baselineMeanMinor: Math.round(mean),
        baselineStdDevMinor: Math.round(stdDev),
        baselineDays: windowSlice.length,
        ratio,
        zScore
      }
    });
  }

  return anomalies;
}
