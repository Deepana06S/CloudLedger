import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { budgetsApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { BudgetForm } from '../components/budgets/BudgetForm.jsx';
import { Card } from '../components/ui/Card.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';

export default function EditBudgetPage() {
  const { id } = useParams();
  const { workspace } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);

  const { data, loading, error, refetch } = useApi(
    (signal) => budgetsApi.get(id, signal),
    [id]
  );

  if (loading && !data) {
    return <LoadingState label="Loading budget..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  const budget = data?.budget;
  if (!budget) return null;

  const handleSubmit = async (payload) => {
    setSaving(true);
    setServerError(null);
    try {
      await budgetsApi.update(id, payload);
      navigate('/budgets');
    } catch (err) {
      setServerError(getErrorMessage(err, 'Failed to update budget'));
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Edit Budget</h1>
        <p className="mt-1 text-sm text-slate-500">
          Update limits, scope, or thresholds and re-evaluate current month alerts.
        </p>
      </div>

      <Card>
        <BudgetForm
          initialBudget={budget}
          currency={workspace?.currency || 'USD'}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/budgets')}
          submitLabel="Save Changes"
          loading={saving}
          serverError={serverError}
        />
      </Card>
    </div>
  );
}
