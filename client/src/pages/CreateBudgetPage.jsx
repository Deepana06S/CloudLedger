import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { budgetsApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { BudgetForm } from '../components/budgets/BudgetForm.jsx';
import { Card } from '../components/ui/Card.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function CreateBudgetPage() {
  const { workspace } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState(null);

  const handleSubmit = async (payload) => {
    setLoading(true);
    setServerError(null);
    try {
      await budgetsApi.create(payload);
      navigate('/budgets');
    } catch (err) {
      setServerError(getErrorMessage(err, 'Failed to create budget'));
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Create Monthly Budget</h1>
        <p className="mt-1 text-sm text-slate-500">
          Set a spending limit and alert thresholds for a cloud dimension.
        </p>
      </div>

      <Card>
        <BudgetForm
          currency={workspace?.currency || 'USD'}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/budgets')}
          submitLabel="Create Budget"
          loading={loading}
          serverError={serverError}
        />
      </Card>
    </div>
  );
}
