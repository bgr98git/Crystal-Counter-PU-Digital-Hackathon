import { useState } from 'react';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { LoadingState, ToastContainer } from './components';
import { useAuth } from './hooks/useAuth';
import { useShopData } from './hooks/useShopData';
import { DashboardLayout } from './layouts/DashboardLayout';
import { AuthPage } from './pages/AuthPage';
import { ShopOnboardingPage } from './pages/ShopOnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { NewBillPage } from './pages/NewBillPage';
import { CustomersUdharPage } from './pages/CustomersUdharPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const PAGE_TITLES = {
  dashboard: 'Dashboard',
  'new-bill': 'New Bill & Munim Ji',
  'customers-udhar': 'Customers & Udhar',
  reports: 'Reports & Ledger',
  settings: 'Settings',
};

function AuthenticatedWorkspace() {
  const [activePage, setActivePage] = useState('dashboard');
  const { customers, bills, payments, loading, error } = useShopData();

  const renderPage = () => {
    switch (activePage) {
      case 'new-bill':
        return <NewBillPage customers={customers} bills={bills} />;
      case 'customers-udhar':
        return (
          <CustomersUdharPage
            customers={customers}
            bills={bills}
            payments={payments}
            loading={loading}
          />
        );
      case 'reports':
        return (
          <ReportsPage
            customers={customers}
            bills={bills}
            payments={payments}
            loading={loading}
          />
        );
      case 'settings':
        return <SettingsPage />;
      case 'dashboard':
      default:
        return (
          <DashboardPage
            customers={customers}
            bills={bills}
            payments={payments}
            loading={loading}
            error={error}
            onNavigate={setActivePage}
          />
        );
    }
  };

  return (
    <DashboardLayout
      activePage={activePage}
      onNavigate={setActivePage}
      pageTitle={PAGE_TITLES[activePage] || 'Dashboard'}
    >
      {renderPage()}
    </DashboardLayout>
  );
}

function AppRouter() {
  const { user, activeShop, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--bg-main)',
        }}
      >
        <LoadingState label="Restoring your Crystal Counter session..." />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  if (activeShop && !activeShop.onboardingCompleted) {
    return <ShopOnboardingPage />;
  }

  return <AuthenticatedWorkspace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppRouter />
        <ToastContainer />
      </AuthProvider>
    </ToastProvider>
  );
}
