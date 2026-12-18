import { useState } from 'react';
import { Store, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button, Card, Input } from '../components';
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

const LANGUAGES = [
  { value: 'en', label: 'English (Default)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'gu', label: 'Gujarati (ગુજરાતી)' },
];

export function ShopOnboardingPage() {
  const { userProfile, activeShop, saveShopSetup, actionLoading, logout } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    name: activeShop?.name || '',
    ownerName: activeShop?.ownerName || userProfile?.fullName || '',
    phone: activeShop?.phone || '',
    address: activeShop?.address || '',
    businessType: activeShop?.businessType || 'Kirana & General Store',
    preferredLanguage: activeShop?.preferredLanguage || 'en',
  });
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim() || form.name.trim().length < 2) {
      setError('Please enter your shop name.');
      return;
    }
    if (!form.ownerName.trim() || form.ownerName.trim().length < 2) {
      setError('Please enter the owner name.');
      return;
    }
    if (!form.phone.trim() || form.phone.trim().length < 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }

    const res = await saveShopSetup(form);
    if (res.ok) {
      addToast({
        variant: 'success',
        title: 'Shop Setup Complete!',
        message: `${form.name.trim()} is ready with Munim Ji.`,
      });
    } else {
      setError(res.error || 'Could not save shop profile.');
    }
  };

  return (
    <div className="cc-auth-page">
      <div style={{ width: '100%', maxWidth: 640 }}>
        <Card glow>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              marginBottom: '1.25rem',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <img
                src="/assets/munimji.jpg"
                alt="Munim Ji"
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 'var(--radius-md)',
                  objectFit: 'cover',
                  border: 'var(--border-accent)',
                }}
              />
              <div>
                <div className="text-gold" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                  <Sparkles size={13} style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
                  Crystal Counter • Shop Setup
                </div>
                <h1 style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                  Namaste! Set up your Shop
                </h1>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={logout}>
              Logout
            </Button>
          </div>

          {error && (
            <div className="cc-alert cc-alert--error" style={{ marginBottom: '1rem' }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.9rem',
              }}
            >
              <Input
                label="Shop Name *"
                icon={Store}
                placeholder="e.g., Shree Krishna General Store"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
              <Input
                label="Owner Name *"
                placeholder="e.g., Rameshbhai Patel"
                value={form.ownerName}
                onChange={(e) => setForm((f) => ({ ...f, ownerName: e.target.value }))}
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.9rem',
              }}
            >
              <Input
                label="Phone Number *"
                type="tel"
                placeholder="e.g., 9876543210"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
              <div className="cc-field">
                <label className="cc-field__label" htmlFor="business-type">
                  Business Type
                </label>
                <select
                  id="business-type"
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

            <Input
              label="Shop Address (Optional)"
              placeholder="e.g., Station Road, Anand, Gujarat"
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            />

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.9rem',
              }}
            >
              <div className="cc-field">
                <label className="cc-field__label" htmlFor="pref-lang">
                  Preferred Language
                </label>
                <select
                  id="pref-lang"
                  className="cc-input"
                  value={form.preferredLanguage}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, preferredLanguage: e.target.value }))
                  }
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <Input label="Currency" value="INR (₹)" disabled />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              icon={CheckCircle2}
              disabled={actionLoading}
              style={{ width: '100%', marginTop: '0.5rem' }}
            >
              {actionLoading ? 'Saving Shop...' : 'Complete Setup & Open Dashboard'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
