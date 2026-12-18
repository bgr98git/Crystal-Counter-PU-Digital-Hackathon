import { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Bell,
  Store,
  ChevronDown,
  Settings,
  LogOut,
  CalendarDays,
} from 'lucide-react';
import { Button } from './Button';

const TODAY_LABEL = new Date().toLocaleDateString('en-IN', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function Topbar({
  title,
  shopName = 'Shree Krishna General Store',
  ownerName = 'Seth Ji',
  onOpenMenu,
  onQuickToast,
  onNavigate,
  onLogout,
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="cc-topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
        <Button
          variant="ghost"
          size="sm"
          className="cc-mobile-menu-btn"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </Button>
        <div style={{ minWidth: 0 }}>
          <h1
            style={{
              fontSize: '1.1rem',
              fontWeight: 700,
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {title}
          </h1>
          <p className="text-subtle" style={{ fontSize: '0.74rem' }}>
            Crystal Counter • Smart Billing &amp; Digital Udhar
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div className="cc-topbar-date" title="Current date">
          <CalendarDays size={15} className="text-gold" />
          <span>{TODAY_LABEL}</span>
        </div>

        <button
          type="button"
          className="cc-icon-btn"
          onClick={onQuickToast}
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell size={18} />
          <span className="cc-icon-btn__dot" />
        </button>

        <div className="cc-profile-dropdown" ref={dropdownRef}>
          <button
            type="button"
            className="cc-profile-trigger"
            onClick={() => setDropdownOpen((o) => !o)}
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
          >
            <div className="cc-profile-avatar">
              <Store size={16} />
            </div>
            <div className="cc-profile-info">
              <span className="cc-profile-name">{shopName}</span>
              <span className="cc-profile-role">{ownerName}</span>
            </div>
            <ChevronDown size={15} className="text-muted" />
          </button>

          {dropdownOpen && (
            <div className="cc-dropdown-menu" role="menu">
              <button
                type="button"
                className="cc-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setDropdownOpen(false);
                  onNavigate('settings');
                }}
              >
                <Store size={15} />
                <span>Shop Profile</span>
              </button>
              <button
                type="button"
                className="cc-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setDropdownOpen(false);
                  onNavigate('settings');
                }}
              >
                <Settings size={15} />
                <span>Settings</span>
              </button>
              <div className="cc-dropdown-divider" />
              <button
                type="button"
                className="cc-dropdown-item cc-dropdown-item--danger"
                role="menuitem"
                onClick={() => {
                  setDropdownOpen(false);
                  onLogout();
                }}
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
