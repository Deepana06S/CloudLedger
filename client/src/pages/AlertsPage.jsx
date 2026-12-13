import { useState } from 'react';
import { alertsApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Pagination } from '../components/ui/Pagination.jsx';
import { Select } from '../components/ui/Select.jsx';
import { Banner, EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDateTime } from '../utils/formatDate.js';

export default function AlertsPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'analyst';

  const [filters, setFilters] = useState({ page: 1, status: '', type: '', severity: '' });
  const [evaluating, setEvaluating] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
  const { data, loading, error, refetch } = useApi(
    (signal) => alertsApi.list(params, signal),
    [filters.page, filters.status, filters.type, filters.severity]
  );

  const handleEvaluate = async () => {
    setEvaluating(true);
    setFeedback(null);
    try {
      const res = await alertsApi.evaluate();
      setFeedback({
        tone: 'success',
        message: `Evaluated budgets and anomalies for ${res.evaluatedMonths.join(', ')}.`
      });
      window.dispatchEvent(new Event('cloudledger:alerts-changed'));
      refetch();
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Failed to evaluate alerts') });
    } finally {
      setEvaluating(false);
    }
  };

  const handleAction = async (id, action) => {
    setBusyId(id);
    setFeedback(null);
    try {
      if (action === 'acknowledge') {
        await alertsApi.acknowledge(id);
      } else {
        await alertsApi.resolve(id);
      }
      window.dispatchEvent(new Event('cloudledger:alerts-changed'));
      refetch();
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, `Failed to ${action} alert`) });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Alerts & Anomaly Feed</h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor budget threshold crossings, forecast overruns, and unusual daily spend spikes.
          </p>
        </div>

        {canManage && (
          <Button onClick={handleEvaluate} loading={evaluating}>
            Run Evaluation Now
          </Button>
        )}
      </div>

      {feedback && (
        <Banner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <Card title="Filter Alerts">
        <div className="flex flex-wrap gap-3">
          <Select
            id="alert-status"
            label="Status"
            value={filters.status}
            onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value, page: 1 }))}
            className="w-40"
          >
            <option value="">All</option>
            <option value="open">Open</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
          </Select>

          <Select
            id="alert-type"
            label="Type"
            value={filters.type}
            onChange={(e) => setFilters((p) => ({ ...p, type: e.target.value, page: 1 }))}
            className="w-48"
          >
            <option value="">All types</option>
            <option value="budget_threshold">Budget Threshold</option>
            <option value="budget_forecast">Budget Forecast</option>
            <option value="anomaly">Spending Anomaly</option>
          </Select>

          <Select
            id="alert-severity"
            label="Severity"
            value={filters.severity}
            onChange={(e) => setFilters((p) => ({ ...p, severity: e.target.value, page: 1 }))}
            className="w-40"
          >
            <option value="">All severities</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
          </Select>
        </div>
      </Card>

      {loading && !data ? (
        <LoadingState label="Loading alerts..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (data?.items || []).length === 0 ? (
        <EmptyState
          title="No alerts found"
          description="No alerts match the selected filters."
        />
      ) : (
        <div className="space-y-3">
          {data.items.map((alert) => (
            <div
              key={alert._id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    tone={
                      alert.severity === 'critical'
                        ? 'danger'
                        : alert.severity === 'warning'
                          ? 'warning'
                          : 'info'
                    }
                  >
                    {alert.severity}
                  </Badge>
                  <Badge tone={alert.status === 'resolved' ? 'success' : 'neutral'}>
                    {alert.status}
                  </Badge>
                  <span className="text-xs font-medium text-slate-500">{alert.type}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">{alert.title}</h3>
                <p className="text-sm text-slate-600">{alert.message}</p>
                <div className="text-xs text-slate-400">
                  Created {formatDateTime(alert.createdAt)}
                  {alert.updatedBy ? ` • Updated by ${alert.updatedBy.name}` : ''}
                </div>
              </div>

              {canManage && alert.status !== 'resolved' && (
                <div className="flex gap-2">
                  {alert.status === 'open' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busyId === alert._id}
                      onClick={() => handleAction(alert._id, 'acknowledge')}
                    >
                      Acknowledge
                    </Button>
                  )}
                  <Button
                    size="sm"
                    loading={busyId === alert._id}
                    onClick={() => handleAction(alert._id, 'resolve')}
                  >
                    Resolve
                  </Button>
                </div>
              )}
            </div>
          ))}
          <Pagination
            pagination={data.pagination}
            onPageChange={(page) => setFilters((p) => ({ ...p, page }))}
          />
        </div>
      )}
    </div>
  );
}
