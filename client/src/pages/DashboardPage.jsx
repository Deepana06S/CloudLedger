import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api/endpoints.js';
import { BreakdownBarChart, SpendTrendChart } from '../components/charts/SpendCharts.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Card } from '../components/ui/Card.jsx';
import { DateFilter } from '../components/ui/DateFilter.jsx';
import { Select } from '../components/ui/Select.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDateTime } from '../utils/formatDate.js';
import { formatMoney } from '../utils/formatMoney.js';

function KpiCard({ label, value, helper }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{value}</div>
      {helper && <div className="mt-1 text-xs text-slate-500">{helper}</div>}
    </div>
  );
}

function BreakdownList({ title, rows = [], currency }) {
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">No expenditure recorded.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((item) => (
            <li key={item.key} className="flex items-center justify-between py-2.5 text-sm">
              <span className="truncate font-medium text-slate-700">{item.key}</span>
              <span className="ml-3 tabular-nums font-semibold text-slate-900">
                {formatMoney(item.amountMinor, currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function DashboardPage() {
  const { workspace, user } = useAuth();
  const currency = workspace?.currency || 'USD';
  const [filters, setFilters] = useState({ from: '', to: '', provider: '' });

  const queryParams = {};
  if (filters.from) queryParams.from = filters.from;
  if (filters.to) queryParams.to = filters.to;
  if (filters.provider) queryParams.provider = filters.provider;

  const { data, loading, error, refetch } = useApi(
    (signal) => dashboardApi.get(queryParams, signal),
    [filters.from, filters.to, filters.provider]
  );

  if (loading && !data) {
    return <LoadingState label="Loading FinOps dashboard..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  const summary = data?.summary || {};
  const forecast = data?.forecast;
  const hasRecords = (data?.dailyTrend?.length || 0) > 0 || (data?.recentImports?.length || 0) > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Cloud Cost Overview</h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time expenditure, budget utilization, and forecasted monthly spend.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <DateFilter
            from={filters.from}
            to={filters.to}
            onChange={({ from, to }) => setFilters((prev) => ({ ...prev, from, to }))}
            onReset={() => setFilters((prev) => ({ ...prev, from: '', to: '' }))}
          />
          <Select
            id="dash-provider"
            label="Provider"
            value={filters.provider}
            onChange={(e) => setFilters((prev) => ({ ...prev, provider: e.target.value }))}
            className="w-36"
          >
            <option value="">All providers</option>
            <option value="aws">AWS</option>
            <option value="azure">Azure</option>
            <option value="gcp">GCP</option>
            <option value="other">Other</option>
          </Select>
        </div>
      </div>

      {!hasRecords ? (
        <EmptyState
          title="No cloud billing data yet"
          description="Import a generic or AWS-style billing CSV file to populate spend analytics, budgets, and alerts."
          action={
            user?.role !== 'viewer' ? (
              <Link
                to="/imports/new"
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                Import Billing CSV
              </Link>
            ) : null
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Spend (Filtered)"
              value={formatMoney(summary.totalSpendMinor || 0, currency)}
              helper="Includes credits & adjustments"
            />
            <KpiCard
              label={`Current Month (${summary.currentMonthKey || ''})`}
              value={formatMoney(summary.currentMonthMinor || 0, currency)}
              helper={
                summary.monthOverMonthPct !== null && summary.monthOverMonthPct !== undefined
                  ? `${summary.monthOverMonthDeltaMinor >= 0 ? '+' : ''}${summary.monthOverMonthPct}% vs ${summary.previousMonthKey}`
                  : `Prev (${summary.previousMonthKey}): ${formatMoney(summary.previousMonthMinor || 0, currency)}`
              }
            />
            <KpiCard
              label="Active Budgets"
              value={String(summary.activeBudgetsCount || 0)}
              helper={`Avg utilization: ${summary.averageBudgetUtilizationPct || 0}%`}
            />
            <KpiCard
              label="Open Alerts"
              value={String(summary.openAlertsCount || 0)}
              helper={
                forecast
                  ? `Est. month-end: ${formatMoney(forecast.projectedMinor || 0, currency)}`
                  : 'Threshold & anomaly monitoring'
              }
            />
          </div>

          {forecast && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-5 py-3.5 text-sm text-blue-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold">
                    {summary.currentMonthKey} Forecast Estimate:{' '}
                    {formatMoney(forecast.projectedMinor, currency)}
                  </span>{' '}
                  <span className="text-blue-800">
                    ({formatMoney(forecast.averageDailyMinor, currency)}/day across{' '}
                    {forecast.sampleDays} recorded day(s), {forecast.confidence} confidence)
                  </span>
                </div>
                <Badge tone="info">Run-Rate Estimate</Badge>
              </div>
              <p className="mt-1 text-xs text-blue-800">{forecast.disclaimer}</p>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Daily Spending Trend">
              <SpendTrendChart data={data.dailyTrend} xKey="date" currency={currency} />
            </Card>
            <Card title="Spend by Cloud Provider">
              <BreakdownBarChart data={data.breakdowns?.byProvider} currency={currency} />
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            <BreakdownList
              title="Top Services"
              rows={data.breakdowns?.byService}
              currency={currency}
            />
            <BreakdownList title="By Team" rows={data.breakdowns?.byTeam} currency={currency} />
            <BreakdownList
              title="By Project"
              rows={data.breakdowns?.byProject}
              currency={currency}
            />
            <BreakdownList
              title="By Environment"
              rows={data.breakdowns?.byEnvironment}
              currency={currency}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card
              title="Active Budget Utilization"
              action={
                <Link to="/budgets" className="text-xs font-medium text-brand-600 hover:underline">
                  Manage budgets
                </Link>
              }
            >
              {(data.budgets || []).length === 0 ? (
                <p className="text-sm text-slate-500">No active budgets configured.</p>
              ) : (
                <div className="space-y-4">
                  {data.budgets.map((b) => (
                    <div key={b.id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-800">{b.name}</span>
                        <span className="tabular-nums text-slate-600">
                          {formatMoney(b.actualMinor, currency)} /{' '}
                          {formatMoney(b.limitMinor, currency)} ({b.utilizationPct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            b.utilizationPct >= 100
                              ? 'bg-red-600'
                              : b.utilizationPct >= 80
                                ? 'bg-amber-500'
                                : 'bg-brand-600'
                          }`}
                          style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <div className="space-y-6">
              <Card
                title="Recent Alerts"
                action={
                  <Link to="/alerts" className="text-xs font-medium text-brand-600 hover:underline">
                    View all
                  </Link>
                }
              >
                {(data.recentAlerts || []).length === 0 ? (
                  <p className="text-sm text-slate-500">No alerts triggered.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.recentAlerts.map((alert) => (
                      <li key={alert._id} className="flex items-start justify-between gap-3 py-2.5">
                        <div>
                          <div className="text-sm font-medium text-slate-800">{alert.title}</div>
                          <div className="text-xs text-slate-500">{formatDateTime(alert.createdAt)}</div>
                        </div>
                        <Badge
                          tone={
                            alert.severity === 'critical'
                              ? 'danger'
                              : alert.severity === 'warning'
                                ? 'warning'
                                : 'info'
                          }
                        >
                          {alert.status}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card
                title="Recent Imports"
                action={
                  <Link
                    to="/imports"
                    className="text-xs font-medium text-brand-600 hover:underline"
                  >
                    Import history
                  </Link>
                }
              >
                {(data.recentImports || []).length === 0 ? (
                  <p className="text-sm text-slate-500">No imports yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.recentImports.map((imp) => (
                      <li key={imp._id} className="flex items-center justify-between py-2 text-sm">
                        <Link
                          to={`/imports/${imp._id}`}
                          className="truncate font-medium text-brand-600 hover:underline"
                        >
                          {imp.filename}
                        </Link>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500">
                            {imp.insertedRows} rows
                          </span>
                          <Badge
                            tone={
                              imp.status === 'completed'
                                ? 'success'
                                : imp.status === 'completed_with_errors'
                                  ? 'warning'
                                  : 'danger'
                            }
                          >
                            {imp.status}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
