import { useState } from 'react';
import { Link } from 'react-router-dom';
import { budgetsApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { ConfirmModal } from '../components/ui/Modal.jsx';
import { Banner, EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatMoney } from '../utils/formatMoney.js';

export default function BudgetsPage() {
  const { user, workspace } = useAuth();
  const currency = workspace?.currency || 'USD';
  const canEdit = user?.role === 'admin' || user?.role === 'analyst';

  const { data, loading, error, refetch } = useApi((signal) => budgetsApi.list(signal), []);
  const [targetDelete, setTargetDelete] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const handleToggle = async (budget) => {
    setBusyId(budget.id);
    setFeedback(null);
    try {
      await budgetsApi.update(budget.id, { enabled: !budget.enabled });
      window.dispatchEvent(new Event('cloudledger:alerts-changed'));
      refetch();
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Failed to update budget') });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!targetDelete) return;
    setBusyId(targetDelete.id);
    try {
      await budgetsApi.remove(targetDelete.id);
      setFeedback({ tone: 'success', message: `Budget "${targetDelete.name}" deleted.` });
      setTargetDelete(null);
      window.dispatchEvent(new Event('cloudledger:alerts-changed'));
      refetch();
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Failed to delete budget') });
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !data) {
    return <LoadingState label="Loading monthly budgets..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  const budgets = data?.budgets || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Monthly Budgets</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track monthly limits, utilization percentages, and threshold alerts.
          </p>
        </div>
        {canEdit && (
          <Link
            to="/budgets/new"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Create Budget
          </Link>
        )}
      </div>

      {feedback && (
        <Banner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {budgets.length === 0 ? (
        <EmptyState
          title="No monthly budgets configured"
          description="Create a workspace, provider, service, team, project, or environment budget to receive threshold and forecast alerts."
          action={
            canEdit ? (
              <Link
                to="/budgets/new"
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                Create First Budget
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {budgets.map((budget) => (
            <Card
              key={budget.id}
              title={budget.name}
              subtitle={
                budget.scope.dimension === 'all'
                  ? 'Scope: All workspace spend'
                  : `Scope: ${budget.scope.dimension} = ${budget.scope.value}`
              }
              action={
                <Badge tone={budget.enabled ? 'success' : 'neutral'}>
                  {budget.enabled ? 'Enabled' : 'Disabled'}
                </Badge>
              }
            >
              <div className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <div className="text-xs text-slate-500">Current Month ({budget.periodKey})</div>
                    <div className="text-xl font-bold tabular-nums text-slate-900">
                      {formatMoney(budget.actualMinor, currency)}{' '}
                      <span className="text-sm font-normal text-slate-500">
                        / {formatMoney(budget.limitMinor, currency)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Utilization</div>
                    <div className="text-lg font-bold tabular-nums text-slate-900">
                      {budget.utilizationPct}%
                    </div>
                  </div>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      budget.utilizationPct >= 100
                        ? 'bg-red-600'
                        : budget.utilizationPct >= 80
                          ? 'bg-amber-500'
                          : 'bg-brand-600'
                    }`}
                    style={{ width: `${Math.min(100, budget.utilizationPct)}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Thresholds: {budget.thresholds.join('%, ')}%</span>
                  {budget.forecast && (
                    <span>
                      Forecast est.: {formatMoney(budget.forecast.projectedMinor, currency)}
                    </span>
                  )}
                </div>

                {canEdit && (
                  <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busyId === budget.id}
                      onClick={() => handleToggle(budget)}
                    >
                      {budget.enabled ? 'Disable' : 'Enable'}
                    </Button>
                    <Link
                      to={`/budgets/${budget.id}/edit`}
                      className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </Link>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setTargetDelete(budget)}
                    >
                      Delete
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(targetDelete)}
        title="Delete Budget"
        message={`Delete budget "${targetDelete?.name}"? Open alerts linked to this budget will be marked resolved.`}
        confirmLabel="Delete Budget"
        loading={busyId === targetDelete?.id}
        onCancel={() => setTargetDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
