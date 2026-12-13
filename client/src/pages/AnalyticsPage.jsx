import { useState } from 'react';
import { costsApi } from '../api/endpoints.js';
import { BreakdownBarChart, SpendTrendChart } from '../components/charts/SpendCharts.jsx';
import { Card } from '../components/ui/Card.jsx';
import { DateFilter } from '../components/ui/DateFilter.jsx';
import { Select } from '../components/ui/Select.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { Table } from '../components/ui/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatMoney } from '../utils/formatMoney.js';

export default function AnalyticsPage() {
  const { workspace } = useAuth();
  const currency = workspace?.currency || 'USD';
  const [filters, setFilters] = useState({
    from: '',
    to: '',
    provider: '',
    team: '',
    project: '',
    environment: '',
    groupBy: 'service'
  });

  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => Boolean(v)));

  const { data, loading, error, refetch } = useApi(
    (signal) => costsApi.analytics(params, signal),
    [
      filters.from,
      filters.to,
      filters.provider,
      filters.team,
      filters.project,
      filters.environment,
      filters.groupBy
    ]
  );

  if (loading && !data) {
    return <LoadingState label="Running cost analytics..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  const dims = data?.dimensions || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Cost Analytics</h1>
        <p className="mt-1 text-sm text-slate-500">
          Analyze historical spending across providers, services, teams, projects, and environments.
        </p>
      </div>

      <Card title="Filters & Grouping">
        <div className="flex flex-wrap items-end gap-3">
          <DateFilter
            from={filters.from}
            to={filters.to}
            onChange={({ from, to }) => setFilters((prev) => ({ ...prev, from, to }))}
            onReset={() => setFilters((prev) => ({ ...prev, from: '', to: '' }))}
          />

          <Select
            id="an-groupBy"
            label="Group By"
            value={filters.groupBy}
            onChange={(e) => setFilters((prev) => ({ ...prev, groupBy: e.target.value }))}
            className="w-40"
          >
            <option value="service">Service</option>
            <option value="provider">Provider</option>
            <option value="team">Team</option>
            <option value="project">Project</option>
            <option value="environment">Environment</option>
          </Select>

          <Select
            id="an-provider"
            label="Provider"
            value={filters.provider}
            onChange={(e) => setFilters((prev) => ({ ...prev, provider: e.target.value }))}
            className="w-36"
          >
            <option value="">All</option>
            {(dims.providers || []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>

          <Select
            id="an-team"
            label="Team"
            value={filters.team}
            onChange={(e) => setFilters((prev) => ({ ...prev, team: e.target.value }))}
            className="w-36"
          >
            <option value="">All</option>
            {(dims.teams || []).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>

          <Select
            id="an-project"
            label="Project"
            value={filters.project}
            onChange={(e) => setFilters((prev) => ({ ...prev, project: e.target.value }))}
            className="w-40"
          >
            <option value="">All</option>
            {(dims.projects || []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>

          <Select
            id="an-env"
            label="Environment"
            value={filters.environment}
            onChange={(e) => setFilters((prev) => ({ ...prev, environment: e.target.value }))}
            className="w-36"
          >
            <option value="">All</option>
            {(dims.environments || []).map((env) => (
              <option key={env} value={env}>
                {env}
              </option>
            ))}
          </Select>
        </div>

        <div className="mt-4 flex flex-wrap gap-6 border-t border-slate-100 pt-4 text-sm">
          <div>
            <span className="text-slate-500">Filtered Total:</span>{' '}
            <span className="font-bold tabular-nums text-slate-900">
              {formatMoney(data?.totalMinor || 0, currency)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Line Items:</span>{' '}
            <span className="font-semibold text-slate-900">{data?.recordCount || 0}</span>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Daily Expenditure">
          <SpendTrendChart data={data?.dailySeries} xKey="date" currency={currency} />
        </Card>
        <Card title="Monthly Expenditure">
          <SpendTrendChart data={data?.monthlySeries} xKey="month" currency={currency} />
        </Card>
      </div>

      <Card title={`Breakdown by ${filters.groupBy}`}>
        <div className="space-y-6">
          <BreakdownBarChart data={(data?.breakdown || []).slice(0, 12)} currency={currency} />
          <Table
            keyField="key"
            rows={data?.breakdown || []}
            columns={[
              { key: 'key', header: filters.groupBy },
              { key: 'count', header: 'Records', align: 'right' },
              {
                key: 'amountMinor',
                header: 'Total Spend',
                align: 'right',
                render: (row) => (
                  <span className="font-semibold">{formatMoney(row.amountMinor, currency)}</span>
                )
              }
            ]}
          />
        </div>
      </Card>
    </div>
  );
}
