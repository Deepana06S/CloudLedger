import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../api/endpoints.js';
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
        summary: { totalSpendMinor: 0 },
        dailyTrend: [],
        recentImports: [],
        recentAlerts: [],
        budgets: [],
        breakdowns: {}
      }))
    }
  };
});

function renderWithRouter(initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Authentication and Protected Routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    authApi.me.mockRejectedValueOnce(new Error('Unauthorized'));
    renderWithRouter(['/budgets']);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /sign in to cloudledger/i })).toBeInTheDocument();
    });
  });

  it('validates and submits the login form', async () => {
    const user = userEvent.setup();
    authApi.me.mockRejectedValueOnce(new Error('Unauthorized'));
    authApi.login.mockResolvedValueOnce({
      user: { id: 'u1', name: 'Alice', email: 'alice@acme.io', role: 'admin' },
      workspace: { id: 'w1', name: 'Acme', currency: 'USD' }
    });

    renderWithRouter(['/login']);

    await waitFor(() => {
      expect(screen.getByLabelText(/work email/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/work email/i), 'alice@acme.io');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(authApi.login).toHaveBeenCalledWith({
        email: 'alice@acme.io',
        password: 'Password123!'
      });
    });
  });

  it('validates and submits the registration form', async () => {
    const user = userEvent.setup();
    authApi.me.mockRejectedValueOnce(new Error('Unauthorized'));
    authApi.register.mockResolvedValueOnce({
      user: { id: 'u1', name: 'Bob', email: 'bob@acme.io', role: 'admin' },
      workspace: { id: 'w1', name: 'Bob Org', currency: 'EUR' }
    });

    renderWithRouter(['/register']);

    await waitFor(() => {
      expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /create workspace/i }));
    expect(screen.getByText(/name must be at least 2 characters/i)).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/full name/i), 'Bob Builder');
    await user.type(screen.getByLabelText(/work email/i), 'bob@acme.io');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.type(screen.getByLabelText(/organization/i), 'Bob Org');
    await user.selectOptions(screen.getByLabelText(/currency/i), 'EUR');
    await user.click(screen.getByRole('button', { name: /create workspace/i }));

    await waitFor(() => {
      expect(authApi.register).toHaveBeenCalledWith({
        name: 'Bob Builder',
        email: 'bob@acme.io',
        password: 'Password123!',
        workspaceName: 'Bob Org',
        currency: 'EUR'
      });
    });
  });
});
