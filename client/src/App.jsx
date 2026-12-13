import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell.jsx';
import { ProtectedRoute, PublicOnlyRoute } from './components/layout/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import AlertsPage from './pages/AlertsPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import BudgetsPage from './pages/BudgetsPage.jsx';
import CostRecordsPage from './pages/CostRecordsPage.jsx';
import CreateBudgetPage from './pages/CreateBudgetPage.jsx';
import CsvImportPage from './pages/CsvImportPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import EditBudgetPage from './pages/EditBudgetPage.jsx';
import ImportDetailsPage from './pages/ImportDetailsPage.jsx';
import ImportHistoryPage from './pages/ImportHistoryPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MembersPage from './pages/MembersPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProfileSettingsPage from './pages/ProfileSettingsPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import WorkspaceSettingsPage from './pages/WorkspaceSettingsPage.jsx';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/costs" element={<CostRecordsPage />} />
          <Route path="/imports" element={<ImportHistoryPage />} />
          <Route path="/imports/:id" element={<ImportDetailsPage />} />
          <Route path="/budgets" element={<BudgetsPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/settings/workspace" element={<WorkspaceSettingsPage />} />
          <Route path="/settings/profile" element={<ProfileSettingsPage />} />

          <Route element={<ProtectedRoute allowedRoles={['admin', 'analyst']} />}>
            <Route path="/imports/new" element={<CsvImportPage />} />
            <Route path="/budgets/new" element={<CreateBudgetPage />} />
            <Route path="/budgets/:id/edit" element={<EditBudgetPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/settings/members" element={<MembersPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
