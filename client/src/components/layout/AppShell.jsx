import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { alertsApi } from '../../api/endpoints.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { Badge } from '../ui/Badge.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/analytics', label: 'Cost Analytics' },
  { to: '/costs', label: 'Cost Records' },
  { to: '/imports/new', label: 'Import CSV', roles: ['admin', 'analyst'] },
  { to: '/imports', label: 'Import History', end: true },
  { to: '/budgets', label: 'Budgets' },
  { to: '/alerts', label: 'Alerts' },
  { to: '/settings/workspace', label: 'Workspace Settings' },
  { to: '/settings/members', label: 'Team & Members', roles: ['admin'] },
  { to: '/settings/profile', label: 'Profile Settings' }
];

export function AppShell() {
  const { user, workspace, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: alertSummary, refetch: refetchAlerts } = useApi(
    (signal) => alertsApi.list({ status: 'open', limit: 1 }, signal),
    [user?.id],
    { enabled: Boolean(user) }
  );

  useEffect(() => {
    const onAlertsChanged = () => refetchAlerts();
    window.addEventListener('cloudledger:alerts-changed', onAlertsChanged);
    return () => window.removeEventListener('cloudledger:alerts-changed', onAlertsChanged);
  }, [refetchAlerts]);

  const openAlertsCount = alertSummary?.openCount || 0;

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              CL
            </span>
            <div>
              <div className="text-sm font-semibold text-slate-900">CloudLedger</div>
              <div className="text-[11px] text-slate-500">FinOps Platform</div>
            </div>
          </Link>
        </div>

        <nav className="space-y-1 p-3" aria-label="Primary navigation">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <span>{item.label}</span>
              {item.to === '/alerts' && openAlertsCount > 0 && (
                <Badge tone="danger">{openAlertsCount}</Badge>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4">
        <div className="rounded-lg bg-slate-50 p-3 text-xs">
          <div className="font-medium text-slate-800">{workspace?.name || 'Workspace'}</div>
          <div className="mt-1 flex items-center justify-between text-slate-500">
            <span>Currency: {workspace?.currency || 'USD'}</span>
            <Badge tone="info">{user?.role}</Badge>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 bg-white shadow-xl">{navContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Toggle navigation"
            >
              Menu
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-sm font-medium text-slate-700">{workspace?.name}</span>
              <Badge tone="neutral">{workspace?.currency || 'USD'}</Badge>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/alerts"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <span>Alerts</span>
              <Badge tone={openAlertsCount > 0 ? 'danger' : 'neutral'}>{openAlertsCount}</Badge>
            </Link>

            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <Link to="/settings/profile" className="text-right hover:underline">
                <div className="text-xs font-semibold text-slate-800">{user?.name}</div>
                <div className="text-[11px] text-slate-500">{user?.email}</div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
