import {
  LayoutDashboard,
  ReceiptIndianRupee,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-bill', label: 'New Bill', icon: ReceiptIndianRupee },
  { id: 'customers-udhar', label: 'Customers & Udhar', icon: Users },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activePage,
  onNavigate,
  isOpen,
  onClose,
  isCollapsed,
  onToggleCollapse,
  onLogout,
}) {
  return (
    <>
      {isOpen && <div className="cc-sidebar-backdrop" onClick={onClose} />}
      <aside
        className={[
          'cc-sidebar',
          isOpen ? 'cc-sidebar--open' : '',
          isCollapsed ? 'cc-sidebar--collapsed' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="cc-sidebar__brand">
          <div className="cc-sidebar__logo">
            <Sparkles size={20} />
          </div>
          {!isCollapsed && (
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '1.02rem', letterSpacing: '-0.01em' }}>
                Crystal Counter
              </div>
              <div className="text-subtle" style={{ fontSize: '0.7rem', lineHeight: 1.3 }}>
                Your Shop. Your Business. Your Munim Ji.
              </div>
            </div>
          )}
          <button
            type="button"
            className="cc-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav className="cc-sidebar__nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={isCollapsed ? item.label : undefined}
                className={`cc-nav-item ${isActive ? 'cc-nav-item--active' : ''}`}
                onClick={() => {
                  onNavigate(item.id);
                  onClose();
                }}
              >
                <Icon size={18} style={{ flexShrink: 0 }} />
                {!isCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="cc-sidebar__footer">
          {!isCollapsed && (
            <div className="cc-munim-mini" style={{ marginBottom: '0.65rem' }}>
              <img
                src="/assets/munimji.jpg"
                alt="Munim Ji"
                style={{ objectPosition: 'center top' }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>Munim Ji</div>
                <div className="cc-online-pill">
                  <span className="cc-online-dot" />
                  <span>Ready for Hisab</span>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            title={isCollapsed ? 'Logout' : undefined}
            className="cc-nav-item cc-nav-item--logout"
            onClick={() => {
              onLogout();
              onClose();
            }}
          >
            <LogOut size={18} style={{ flexShrink: 0 }} />
            {!isCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
