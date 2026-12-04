import { lazy, StrictMode, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router';
import './styles.css';
import { AuthProvider, useAuth } from './lib/auth';
import { ApiError } from './lib/api';
import { ToastProvider } from './components/ui';
import { Layout } from './components/Layout';
import { AcceptInvitePage, LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';

// Pages other than login and the dashboard load when first opened, so the
// first screen downloads less.
const page = <T extends string>(load: () => Promise<Record<T, ComponentType>>, name: T) => lazy(() => load().then((m) => ({ default: m[name] })));
const PaymentsPage = page(() => import('./pages/Payments'), 'PaymentsPage');
const PlanRequestsPage = page(() => import('./pages/Plans'), 'PlanRequestsPage');
const PlansPage = page(() => import('./pages/Plans'), 'PlansPage');
const CouponsPage = page(() => import('./pages/Coupons'), 'CouponsPage');
const BannersPage = page(() => import('./pages/Banners'), 'BannersPage');
const ReferralsPage = page(() => import('./pages/Referrals'), 'ReferralsPage');
const ListingsPage = page(() => import('./pages/Listings'), 'ListingsPage');
const ReportsPage = page(() => import('./pages/Reports'), 'ReportsPage');
const RentalIssuesPage = page(() => import('./pages/RentalIssues'), 'RentalIssuesPage');
const UserDetailPage = page(() => import('./pages/Users'), 'UserDetailPage');
const UsersPage = page(() => import('./pages/Users'), 'UsersPage');
const CategoriesPage = page(() => import('./pages/Catalogue'), 'CategoriesPage');
const CitiesPage = page(() => import('./pages/Catalogue'), 'CitiesPage');
const PushPage = page(() => import('./pages/Push'), 'PushPage');
const InsightsPage = page(() => import('./pages/Insights'), 'InsightsPage');
const SettingsPage = page(() => import('./pages/Settings'), 'SettingsPage');
const IdVerificationsPage = page(() => import('./pages/IdVerifications'), 'IdVerificationsPage');
const AdminsPage = page(() => import('./pages/Staff'), 'AdminsPage');
const AuditPage = page(() => import('./pages/Staff'), 'AuditPage');
const SessionsPage = page(() => import('./pages/Staff'), 'SessionsPage');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (n, e) => !(e instanceof ApiError && e.status >= 400 && e.status < 500) && n < 2,
      refetchOnWindowFocus: true,
    },
  },
});

function Guard() {
  const { stage } = useAuth();
  const loc = useLocation();
  if (stage === 'loading') return <div className="login-wrap"><div className="spinner" /></div>;
  if (stage !== 'ready') return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  return <Layout />;
}

function SuperOnly() {
  const { isSuper } = useAuth();
  return isSuper ? <Outlet /> : <Navigate to="/" replace />;
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/accept-invite', element: <AcceptInvitePage /> },
  {
    path: '/',
    element: <Guard />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'payments', element: <PaymentsPage /> },
      { path: 'plan-requests', element: <PlanRequestsPage /> },
      { path: 'plans', element: <PlansPage /> },
      { path: 'coupons', element: <CouponsPage /> },
      { path: 'referrals', element: <ReferralsPage /> },
      { path: 'listings', element: <ListingsPage /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'rental-problems', element: <RentalIssuesPage /> },
      { path: 'users', element: <UsersPage /> },
      { path: 'users/:id', element: <UserDetailPage /> },
      { path: 'cities', element: <CitiesPage /> },
      { path: 'categories', element: <CategoriesPage /> },
      { path: 'banners', element: <BannersPage /> },
      { path: 'push', element: <PushPage /> },
      { path: 'insights', element: <InsightsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'sessions', element: <SessionsPage /> },
      {
        element: <SuperOnly />,
        children: [
          { path: 'id-verifications', element: <IdVerificationsPage /> },
          { path: 'admins', element: <AdminsPage /> },
          { path: 'audit', element: <AuditPage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

// Apply the saved theme before the first paint (no white flash in dark mode).
try {
  const t = localStorage.getItem('rn-theme');
  document.documentElement.dataset.theme = t === 'dark' || t === 'light' ? t : window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
} catch {
  document.documentElement.dataset.theme = 'light';
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
