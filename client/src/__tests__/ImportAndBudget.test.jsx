import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { importsApi } from '../api/endpoints.js';
import { BudgetForm } from '../components/budgets/BudgetForm.jsx';
import CsvImportPage from '../pages/CsvImportPage.jsx';

vi.mock('../api/endpoints.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    importsApi: {
      preview: vi.fn(),
      commit: vi.fn()
    }
  };
});

describe('CSV Preview Workflow & Budget Form Validation', () => {
  it('uploads a CSV, displays suggested mappings and preview rows', async () => {
    const user = userEvent.setup();
    importsApi.preview.mockResolvedValueOnce({
      headers: ['Date', 'Service', 'Cost', 'Team'],
      delimiter: ',',
      sampleRows: [{ Date: '2026-12-01', Service: 'AmazonEC2', Cost: '42.50', Team: 'platform' }],
      suggestedMapping: {
        date: 'Date',
        service: 'Service',
        cost: 'Cost',
        team: 'Team'
      }
    });

    render(
      <MemoryRouter>
        <CsvImportPage />
      </MemoryRouter>
    );

    const file = new File(['Date,Service,Cost,Team\n2026-12-01,AmazonEC2,42.50,platform'], 'bill.csv', {
      type: 'text/csv'
    });
    const input = screen.getByLabelText(/csv billing file/i);
    await user.upload(input, file);
    await user.click(screen.getByRole('button', { name: /preview csv/i }));

    await waitFor(() => {
      expect(screen.getByText(/preview rows \(first 1\)/i)).toBeInTheDocument();
    });

    expect(screen.getByLabelText(/usage date \*/i)).toHaveValue('Date');
    expect(screen.getByLabelText(/service \*/i)).toHaveValue('Service');
    expect(screen.getByLabelText(/cost amount \*/i)).toHaveValue('Cost');
    expect(screen.getByText('AmazonEC2')).toBeInTheDocument();
  });

  it('validates budget form inputs and converts decimal limits to integer minor units', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<BudgetForm currency="USD" onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /save budget/i }));
    expect(screen.getByText(/budget name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid positive usd amount/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/budget name/i), 'Platform Monthly');
    await user.selectOptions(screen.getByLabelText(/scope dimension/i), 'team');
    await user.type(screen.getByLabelText(/target team/i), 'platform');
    await user.type(screen.getByLabelText(/monthly limit/i), '1250.75');
    await user.click(screen.getByRole('button', { name: /save budget/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Platform Monthly',
      scope: { dimension: 'team', value: 'platform' },
      limitMinor: 125075,
      thresholds: [50, 80, 100],
      enabled: true
    });
  });
});
