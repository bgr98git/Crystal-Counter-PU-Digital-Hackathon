import { Package, ArrowLeft } from 'lucide-react';
import { Card, Button, Badge } from '../components';

export function ProductsPage({ onNavigate }) {
  return (
    <Card
      title="Products & Inventory"
      subtitle="Catalog & stock management placeholder"
      action={<Badge variant="brand">Coming Soon</Badge>}
      glow
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Package size={22} className="text-gold" />
          <p className="text-muted">
            Manage kirana items, SKU pricing, low-stock alerts, and barcode/quick-pick tags here.
          </p>
        </div>
        <Button variant="secondary" icon={ArrowLeft} onClick={() => onNavigate('dashboard')}>
          Back to Dashboard
        </Button>
      </div>
    </Card>
  );
}
