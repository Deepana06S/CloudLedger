import { useState } from 'react';
import { costsApi } from '../api/endpoints.js';
import { Badge } from '../components/ui/Badge.jsx';
import { Card } from '../components/ui/Card.jsx';
import { DateFilter } from '../components/ui/DateFilter.jsx';
import { Input } from '../components/ui/Input.jsx';
import { Pagination } from '../components/ui/Pagination.jsx';
import { Select } from '../components/ui/Select.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { Table } from '../components/ui/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatUtcDate } from '../utils/formatDate.js';
import { formatMoney } from '../utils/formatMoney.js';

export default function CostRecordsPage() {
  const { workspace } = useAuth();
  const currency = workspace?.currency || 'USD';
  const [filters, setFilters] = useState({
    page: 1,
    limit: 20,
    from: '',
    to: '',
    provider: '',
    search: '',
    sortBy: 'usageDate',
    sortDir: 'desc'
  });

  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
  const { data, loading, error, refetch } = useApi(
    (signal) => costsApi.list(params, signal),
    [
      filters.page,
      filters.from,
      filters.to,
      filters.provider,
      filters.search,
      filters.sortBy,
      filters.sortDir
    ]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Cost Records Ledger</h1>
        <p className="mt-1 text-sm text-slate-500">
          Inspect normalized billing rows, tags, and credit adjustments.
        </p>
      </div>

      <Card title="Filter & Sort">
        <div className="flex flex-wrap items-end gap-3">
          <DateFilter
            from={filters.from}
            to={filters.to}
            onChange={({ from, to }) => setFilters((p) => ({ ...p, from, to, page: 1 }))}
            onReset={() => setFilters((p) => ({ ...p, from: '', to: '', page: 1 }))}
          />
          <Select
            id="cost-provider"
            label="Provider"
            value={filters.provider}
            onChange={(e) => setFilters((p) => ({ ...p, provider: e.target.value, page: 1 }))}
            className="w-36"
          >
            <option value="">All</option>
            <option value="aws">AWS</option>
            <option value="azure">Azure</option>
            <option value="gcp">GCP</option>
            <option value="other">Other</option>
          </Select>
          <Input
            id="cost-search"
            label="Search"
            placeholder="Service, team, resource..."
            value={filters.search}
            onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
            className="w-56"
          />
          <Select
            id="cost-sortBy"
            label="Sort By"
            value={filters.sortBy}
            onChange={(e) => setFilters((p) => ({ ...p, sortBy: e.target.value, page: 1 }))}
            className="w-36"
          >
            <option value="usageDate">Date</option>
            <option value="amountMinor">Cost</option>
            <option value="service">Service</option>
            <option value="provider">Provider</option>
          </Select>
          <Select
            id="cost-sortDir"
            label="Direction"
            value={filters.sortDir}
            onChange={(e) => setFilters((p) => ({ ...p, sortDir: e.target.value, page: 1 }))}
            className="w-32"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </Select>
        </div>
      </Card>

      {loading && !data ? (
        <LoadingState label="Loading cost records..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <Card
          title="Records"
          subtitle={`Total for filter: ${formatMoney(data?.totalMinor || 0, currency)}`}
        >
          <Table
            rows={data?.items || []}
            emptyMessage="No cost records match your filters."
            columns={[
              {
                key: 'usageDate',
                header: 'Date',
                render: (row) => <span className="whitespace-nowrap">{formatUtcDate(row.usageDate)}</span>
              },
              {
                key: 'provider',
                header: 'Provider',
                render: (row) => <Badge tone="info">{row.provider.toUpperCase()}</Badge>
              },
              { key: 'service', header: 'Service' },
              { key: 'team', header: 'Team' },
              { key: 'project', header: 'Project' },
              { key: 'environment', header: 'Env' },
              {
                key: 'tags',
                header: 'Tags',
                render: (row) =>
                  row.tags ? (
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(row.tags)
                        .slice(0, 3)
                        .map(([k, v]) => (
                          <Badge key={k} tone="neutral">
                            {k}={v}
                          </Badge>
                        ))}
                    </div>
                  ) : (
                    '—'
                  )
              },
              {
                key: 'amountMinor',
                header: 'Amount',
                align: 'right',
                render: (row) => (
                  <span
                    className={`font-semibold ${row.amountMinor < 0 ? 'text-emerald-700' : 'text-slate-900'}`}
                  >
                    {formatMoney(row.amountMinor, currency)}
                  </span>
                )
              }
            ]}
          />
          <Pagination
            pagination={data?.pagination}
            onPageChange={(page) => setFilters((p) => ({ ...p, page }))}
          />
        </Card>
      )}
    </div>
  );
}
