import { useState } from 'react';
import { decimalInputToMinor, minorToInputString } from '../../utils/formatMoney.js';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { Select } from '../ui/Select.jsx';

export function BudgetForm({
  initialBudget = null,
  currency = 'USD',
  onSubmit,
  onCancel,
  submitLabel = 'Save Budget',
  loading = false,
  serverError = null
}) {
  const [name, setName] = useState(initialBudget?.name || '');
  const [dimension, setDimension] = useState(initialBudget?.scope?.dimension || 'all');
  const [scopeValue, setScopeValue] = useState(initialBudget?.scope?.value || '');
  const [limitInput, setLimitInput] = useState(
    initialBudget ? minorToInputString(initialBudget.limitMinor, currency) : ''
  );
  const [thresholdsInput, setThresholdsInput] = useState(
    initialBudget?.thresholds ? initialBudget.thresholds.join(', ') : '50, 80, 100'
  );
  const [enabled, setEnabled] = useState(
    initialBudget?.enabled !== undefined ? initialBudget.enabled : true
  );
  const [errors, setErrors] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};

    if (!name.trim() || name.trim().length < 2) {
      nextErrors.name = 'Budget name must be at least 2 characters.';
    }

    if (dimension !== 'all' && !scopeValue.trim()) {
      nextErrors.scopeValue = `Enter a value for ${dimension}.`;
    }

    const limitMinor = decimalInputToMinor(limitInput, currency);
    if (!limitMinor) {
      nextErrors.limitInput = `Enter a valid positive ${currency} amount.`;
    }

    const parsedThresholds = thresholdsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => Number(s));

    if (
      parsedThresholds.length === 0 ||
      parsedThresholds.some((n) => !Number.isInteger(n) || n < 1 || n > 500)
    ) {
      nextErrors.thresholdsInput = 'Enter comma-separated whole percentages (e.g. 50, 80, 100).';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({
      name: name.trim(),
      scope: {
        dimension,
        ...(dimension !== 'all' ? { value: scopeValue.trim() } : {})
      },
      limitMinor,
      thresholds: [...new Set(parsedThresholds)].sort((a, b) => a - b),
      enabled
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {serverError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {serverError}
        </div>
      )}

      <Input
        id="budget-name"
        label="Budget Name"
        placeholder="e.g. Production AWS Monthly"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          id="budget-dimension"
          label="Scope Dimension"
          value={dimension}
          onChange={(e) => setDimension(e.target.value)}
        >
          <option value="all">All Workspace Spend</option>
          <option value="provider">Cloud Provider (aws, azure, gcp, other)</option>
          <option value="service">Service</option>
          <option value="team">Team</option>
          <option value="project">Project</option>
          <option value="environment">Environment</option>
        </Select>

        {dimension !== 'all' && (
          <Input
            id="budget-scope-value"
            label={`Target ${dimension}`}
            placeholder={dimension === 'provider' ? 'aws' : `Enter ${dimension} name`}
            value={scopeValue}
            onChange={(e) => setScopeValue(e.target.value)}
            error={errors.scopeValue}
          />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="budget-limit"
          label={`Monthly Limit (${currency})`}
          placeholder="1000.00"
          value={limitInput}
          onChange={(e) => setLimitInput(e.target.value)}
          error={errors.limitInput}
        />

        <Input
          id="budget-thresholds"
          label="Alert Thresholds (%)"
          placeholder="50, 80, 100"
          hint="Comma-separated percentages"
          value={thresholdsInput}
          onChange={(e) => setThresholdsInput(e.target.value)}
          error={errors.thresholdsInput}
        />
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
        />
        <span>Budget evaluation enabled</span>
      </label>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={loading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
