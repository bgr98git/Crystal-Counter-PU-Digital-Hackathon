import { useState } from 'react';
import { Sidebar, Topbar } from '../components';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

export function DashboardLayout({ activePage, onNavigate, pageTitle, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { logout, userProfile, activeShop } = useAuth();
  const { addToast } = useToast();

  const handleLogout = async () => {
    await logout();
    addToast({
      variant: 'info',
      title: 'Signed Out',
      message: 'You have been securely logged out of Crystal Counter.',
    });
  };

  return (
    <div className={`cc-shell ${sidebarCollapsed ? 'cc-shell--collapsed' : ''}`}>
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onLogout={handleLogout}
      />

      <div className="cc-main-wrap">
        <Topbar
          title={pageTitle}
          shopName={activeShop?.name || 'Shree Krishna General Store'}
          ownerName={userProfile?.fullName || 'Seth Ji'}
          onOpenMenu={() => setSidebarOpen(true)}
          onNavigate={onNavigate}
          onLogout={handleLogout}
          onQuickToast={() =>
            addToast({
              variant: 'info',
              title: '2 Pending Udhar Reminders',
              message: 'Munim Ji flagged Ramesh Kirana & Mohan Dairy for today.',
            })
          }
        />
        <main className="cc-content">{children}</main>
      </div>
    </div>
  );
}
