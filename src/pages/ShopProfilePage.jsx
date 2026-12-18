import { Store, ArrowLeft } from 'lucide-react';
import { Card, Button, Badge } from '../components';
import { useAuth } from '../hooks/useAuth';

export function ShopProfilePage({ onNavigate }) {
  const { user, userProfile, activeShop } = useAuth();

  return (
    <Card
      title="Shop Profile"
      subtitle={activeShop?.name || 'Shree Krishna General Store'}
      action={<Badge variant="success">Authenticated Shop</Badge>}
      glow
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Store size={22} className="text-gold" />
          <div className="text-muted" style={{ fontSize: '0.9rem' }}>
            <div>
              <strong>Shop Name:</strong> {activeShop?.name || 'Shree Krishna General Store'}
            </div>
            <div>
              <strong>Owner:</strong> {userProfile?.fullName || user?.displayName || 'Seth Ji'}
            </div>
            <div>
              <strong>Email:</strong> {userProfile?.email || user?.email || '—'}
            </div>
            <div>
              <strong>Shop ID:</strong>{' '}
              <span className="font-mono text-gold">{activeShop?.shopId || '—'}</span>
            </div>
          </div>
        </div>
        <Button variant="secondary" icon={ArrowLeft} onClick={() => onNavigate('dashboard')}>
          Back to Dashboard
        </Button>
      </div>
    </Card>
  );
}
