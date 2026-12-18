import { useState } from 'react';
import { Store, Save, LogOut, ShieldCheck } from 'lucide-react';
import { Card, Button, Input, Badge } from '../components';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

const BUSINESS_TYPES = [
  'Kirana & General Store',
  'Dairy & Bakery',
  'Medical & Pharmacy',
  'Hardware & Electrical',
  'Clothing & Footwear',
  'Fruits & Vegetables',
  'Other Retail Shop',
];

export function SettingsPage() {
  const { user, userProfile, activeShop, saveShopSetup, actionLoading, logout } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    name: activeShop?.name || '',
    ownerName: activeShop?.ownerName || userProfile?.fullName || '',
    phone: activeShop?.phone || '',
    address: activeShop?.address || '',
    businessType: activeShop?.businessType || 'Kirana & General Store',
    preferredLanguage: activeShop?.preferredLanguage || 'en',
  });

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.ownerName.trim()) {
      addToast({
        variant: 'danger',
        title: 'Required Fields',
        message: 'Shop name and owner name are required.',
      });
      return;
    }

    const res = await saveShopSetup(form);
    if (res.ok) {
      addToast({
        variant: 'success',
        title: 'Settings Updated',
        message: 'Shop profile and language preferences saved.',
      });
    } else {
      addToast({
        variant: 'danger',
        title: 'Save Failed',
        message: res.error || 'Could not update settings.',
      });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <Card
        title="Shop Profile & Preferences"
        subtitle="Update your shop details, contact info, and Munim Ji language"
        action={<Badge variant="success">INR ₹</Badge>}
        glow
      >
        <form
          onSubmit={handleSave}
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1rem',
            }}
          >
            <Input
              label="Shop Name"
              icon={Store}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <Input
              label="Owner Name"
              value={form.ownerName}
              onChange={(e) => setForm((f) => ({ ...f, ownerName: e.target.value }))}
            />
            <Input
              label="Phone Number"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
            <div className="cc-field">
              <label className="cc-field__label" htmlFor="settings-business-type">
                Business Type
              </label>
              <select
                id="settings-business-type"
                className="cc-input"
                value={form.businessType}
                onChange={(e) => setForm((f) => ({ ...f, businessType: e.target.value }))}
              >
                {BUSINESS_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '1rem',
            }}
          >
            <Input
              label="Shop Address"
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            />
            <div className="cc-field">
              <label className="cc-field__label" htmlFor="settings-lang">
                Preferred Language
              </label>
              <select
                id="settings-lang"
                className="cc-input"
                value={form.preferredLanguage}
                onChange={(e) =>
                  setForm((f) => ({ ...f, preferredLanguage: e.target.value }))
                }
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="gu">Gujarati (ગુજરાતી)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
            <Button type="submit" icon={Save} disabled={actionLoading}>
              {actionLoading ? 'Saving...' : 'Save Shop Settings'}
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Account & Security"
        subtitle="Authenticated Firebase account and isolated shop ID"
        action={<Badge variant="brand">Protected</Badge>}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ShieldCheck size={17} className="text-success" />
              <span>
                <strong>Email:</strong> {userProfile?.email || user?.email || '—'}
              </span>
            </div>
            <div className="text-muted">
              <strong>Username:</strong> {userProfile?.username || '—'}
            </div>
            <div className="text-muted">
              <strong>Shop ID:</strong>{' '}
              <span className="font-mono text-gold">{activeShop?.shopId || '—'}</span>
            </div>
          </div>

          <Button variant="danger" icon={LogOut} onClick={logout}>
            Logout
          </Button>
        </div>
      </Card>
    </div>
  );
}
