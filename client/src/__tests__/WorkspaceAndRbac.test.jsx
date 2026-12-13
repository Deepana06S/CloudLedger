import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, budgetsApi, costsApi } from '../api/endpoints.js';
import { AppRoutes } from '../App.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';

vi.mock('../api/endpoints.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    authApi: {
      me: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      updateProfile: vi.fn()
    },
    alertsApi: {
      list: vi.fn(async () => ({ items: [], openCount: 0 }))
    },
    dashboardApi: {
      get: vi.fn(async () => ({
        summary: { totalSpendMinor: 0, activeBudgetsCount: 0, openAlertsCount: 0 },
        dailyTrend: [],
        recentImports: [],
        recentAlerts: [],
        budgets: [],
        breakdowns: {}
      }))
    },
    budgetsApi: {
      list: vi.fn(),
      update: vi.fn(),
      remove: vi.fn()
    },
    costsApi: {
      list: vi.fn()
    }
  };
});

function renderAuthenticatedRoutes(initialEntries) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('RBAC Navigation, Budgets Toggle, and Cost Pagination UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hides restricted navigation links and blocks restricted routes for viewer role', async () => {
    authApi.me.mockResolvedValue({
      user: { id: 'u2', name: 'Vera Viewer', email: 'vera@acme.io', role: 'viewer' },
      workspace: { id: 'w1', name: 'Acme FinOps', currency: 'USD' }
    });

    renderAuthenticatedRoutes(['/imports/new']);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /cloud cost overview/i })).toBeInTheDocument();
    });

    expect(screen.queryByRole('link', { name: /import csv/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /team & members/i })).not.toBeInTheDocument();
  });

  it('toggles budget enabled state on BudgetsPage', async () => {
    const user = userEvent.setup();
    authApi.me.mockResolvedValue({
      user: { id: 'u1', name: 'Alice Admin', email: 'alice@acme.io', role: 'admin' },
      workspace: { id: 'w1', name: 'Acme FinOps', currency: 'USD' }
    });
    budgetsApi.list.mockResolvedValue({
      budgets: [
        {
          id: 'b1',
          name: 'Platform Cap',
          scope: { dimension: 'team', value: 'platform' },
          limitMinor: 10000,
          actualMinor: 6000,
          utilizationPct: 60,
          thresholds: [50, 80, 100],
          enabled: true,
          periodKey: '2026-12'
        }
      ]
    });
    budgetsApi.update.mockResolvedValue({ budget: { id: 'b1', enabled: false } });

    renderAuthenticatedRoutes(['/budgets']);

    await waitFor(() => {
      expect(screen.getByText('Platform Cap')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /disable/i }));
    await waitFor(() => {
      expect(budgetsApi.update).toHaveBeenCalledWith('b1', { enabled: false });
    });
  });

  it('renders paginated cost records and handles Next page navigation', async () => {
    const user = userEvent.setup();
    authApi.me.mockResolvedValue({
      user: { id: 'u1', name: 'Alice Admin', email: 'alice@acme.io', role: 'admin' },
      workspace: { id: 'w1', name: 'Acme FinOps', currency: 'USD' }
    });
    costsApi.list.mockResolvedValue({
      items: [
        {
          _id: 'c1',
          usageDate: '2026-12-01T00:00:00.000Z',
          provider: 'aws',
          service: 'AmazonEC2',
          team: 'platform',
          project: 'core-api',
          environment: 'prod',
          amountMinor: 12500
        }
      ],
      totalMinor: 25000,
      pagination: { page: 1, limit: 20, total: 25, totalPages: 2 }
    });

    renderAuthenticatedRoutes(['/costs']);

    await waitFor(() => {
      expect(screen.getByText('AmazonEC2')).toBeInTheDocument();
    });

    expect(screen.getByText(/page 1 of 2 \(25 total\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() => {
      expect(costsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.anything()
      );
    });
  });
});
