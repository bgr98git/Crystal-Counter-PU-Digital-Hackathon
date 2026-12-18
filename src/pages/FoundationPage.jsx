import { useState } from 'react';
import {
  Search,
  Plus,
  CheckCircle2,
  Sparkles,
  IndianRupee,
  ArrowUpRight,
  Layers,
} from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Badge,
  Modal,
  Table,
  Spinner,
  Skeleton,
} from '../components';
import { useToast } from '../hooks/useToast';
import { formatINR } from '../utils/formatters';

const PALETTE = [
  { name: 'Main Background', hex: '#21150F', token: '--bg-main' },
  { name: 'Sidebar', hex: '#2D1E15', token: '--bg-sidebar' },
  { name: 'Cards', hex: '#392519', token: '--bg-card' },
  { name: 'Gold', hex: '#E7AD49', token: '--color-gold' },
  { name: 'Orange', hex: '#F28B24', token: '--color-orange' },
  { name: 'Cream', hex: '#F4E5C9', token: '--color-cream' },
  { name: 'Success', hex: '#66B987', token: '--color-success' },
];

const SAMPLE_LEDGER = [
  {
    id: 'INV-1041',
    customer: 'Ramesh Kirana Store',
    date: '17 Dec 2026',
    type: 'Bill Paid',
    amount: 2450,
    status: 'Paid',
  },
  {
    id: 'UDH-1042',
    customer: 'Suresh Verma',
    date: '17 Dec 2026',
    type: 'Digital Udhar',
    amount: 880,
    status: 'Pending',
  },
  {
    id: 'INV-1043',
    customer: 'Anita General',
    date: '16 Dec 2026',
    type: 'Bill Paid',
    amount: 4120,
    status: 'Paid',
  },
  {
    id: 'UDH-1044',
    customer: 'Mohan Dairy',
    date: '15 Dec 2026',
    type: 'Digital Udhar',
    amount: 1350,
    status: 'Overdue',
  },
];

export function FoundationPage() {
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [assetStatus, setAssetStatus] = useState({
    munimji: 'loading',
    dashboard: 'loading',
  });

  const filteredLedger = SAMPLE_LEDGER.filter(
    (row) =>
      row.customer.toLowerCase().includes(search.toLowerCase()) ||
      row.id.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      key: 'id',
      label: 'Ref ID',
      render: (val) => <span className="font-mono text-gold">{val}</span>,
    },
    { key: 'customer', label: 'Customer / Party' },
    { key: 'date', label: 'Date', render: (val) => <span className="text-muted">{val}</span> },
    { key: 'type', label: 'Type' },
    {
      key: 'amount',
      label: 'Amount',
      render: (val) => <span className="font-mono">{formatINR(val)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => {
        const variant =
          val === 'Paid' ? 'success' : val === 'Pending' ? 'warning' : 'danger';
        return <Badge variant={variant}>{val}</Badge>;
      },
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Hero / Asset Verification Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '1.25rem',
        }}
      >
        <Card
          title="Munimji — Digital Employee"
          subtitle="Loaded from /assets/munimji.jpg"
          glow
          interactive
          action={
            <Badge variant={assetStatus.munimji === 'loaded' ? 'success' : 'warning'}>
              {assetStatus.munimji === 'loaded' ? 'Asset Verified' : assetStatus.munimji}
            </Badge>
          }
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
            <img
              src="/assets/munimji.jpg"
              alt="Munimji Digital Employee"
              onLoad={() => setAssetStatus((s) => ({ ...s, munimji: 'loaded' }))}
              onError={() => setAssetStatus((s) => ({ ...s, munimji: 'error' }))}
              style={{
                width: 112,
                height: 112,
                borderRadius: 'var(--radius-lg)',
                objectFit: 'cover',
                border: 'var(--border-accent)',
                boxShadow: 'var(--shadow-md)',
              }}
            />
            <div style={{ flex: 1, minWidth: 180 }}>
              <h4 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                Namaste! I am <span className="gradient-text">Munimji</span>
              </h4>
              <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: '0.9rem' }}>
                Your AI-ready shop assistant for smart billing and digital udhar tracking.
              </p>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <Button
                  size="sm"
                  icon={Sparkles}
                  onClick={() =>
                    addToast({
                      variant: 'success',
                      title: 'Munimji Ready',
                      message: 'Foundation verified. Ready for Phase 2!',
                    })
                  }
                >
                  Test Toast
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setModalOpen(true)}>
                  Open Modal
                </Button>
              </div>
            </div>
          </div>
        </Card>

        <Card
          title="Dashboard Visual Reference"
          subtitle="Loaded from /assets/dashboard.jpg"
          interactive
          action={
            <Badge variant={assetStatus.dashboard === 'loaded' ? 'success' : 'warning'}>
              {assetStatus.dashboard === 'loaded' ? 'Asset Verified' : assetStatus.dashboard}
            </Badge>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <img
              src="/assets/dashboard.jpg"
              alt="Crystal Counter Dashboard Reference"
              onLoad={() => setAssetStatus((s) => ({ ...s, dashboard: 'loaded' }))}
              onError={() => setAssetStatus((s) => ({ ...s, dashboard: 'error' }))}
              style={{
                width: '100%',
                height: 150,
                objectFit: 'cover',
                borderRadius: 'var(--radius-md)',
                border: 'var(--border-subtle)',
              }}
            />
            <p className="text-muted" style={{ fontSize: '0.8125rem' }}>
              Warm dark brown fintech aesthetic with gold/orange accents and rounded cards.
            </p>
          </div>
        </Card>
      </div>

      {/* KPI Preview Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '1rem',
        }}
      >
        <Card interactive glow>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>Today&apos;s Billing</span>
            <ArrowUpRight size={16} className="text-gold" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.4rem' }} className="font-mono">
            {formatINR(18450)}
          </div>
          <div style={{ marginTop: '0.5rem' }}>
            <Badge variant="success">+12.4% vs yesterday</Badge>
          </div>
        </Card>

        <Card interactive>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>Pending Udhar</span>
            <IndianRupee size={16} className="text-orange" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.4rem' }} className="font-mono">
            {formatINR(6230)}
          </div>
          <div style={{ marginTop: '0.5rem' }}>
            <Badge variant="warning">4 active khatas</Badge>
          </div>
        </Card>

        <Card interactive>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>Design Tokens</span>
            <Layers size={16} className="text-gold" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.4rem' }}>
            7 Core Colors
          </div>
          <div style={{ marginTop: '0.5rem' }}>
            <Badge variant="brand">CSS Variables Active</Badge>
          </div>
        </Card>
      </div>

      {/* Design System Tokens & Component Showcase */}
      <Card title="Design System Color Palette" subtitle="CSS custom properties in src/styles/tokens.css">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
            gap: '0.85rem',
          }}
        >
          {PALETTE.map((item) => (
            <div
              key={item.hex}
              style={{
                background: 'var(--bg-input)',
                border: 'var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '0.75rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              <div
                style={{
                  height: 44,
                  borderRadius: 'var(--radius-sm)',
                  background: item.hex,
                  border: '1px solid rgba(255,255,255,0.12)',
                }}
              />
              <div style={{ fontWeight: 600, fontSize: '0.82rem' }}>{item.name}</div>
              <div className="font-mono text-gold" style={{ fontSize: '0.75rem' }}>
                {item.hex}
              </div>
              <div className="font-mono text-subtle" style={{ fontSize: '0.7rem' }}>
                {item.token}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Reusable Controls & Loading States */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '1.25rem',
        }}
      >
        <Card title="Buttons & Toast Triggers" subtitle="Reusable button variants & toast notifications">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
            <Button
              variant="primary"
              icon={Plus}
              onClick={() =>
                addToast({
                  variant: 'success',
                  title: 'Bill Created',
                  message: 'Primary button & success toast verified.',
                })
              }
            >
              Primary Action
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                addToast({
                  variant: 'warning',
                  title: 'Udhar Reminder',
                  message: 'Secondary button & warning toast verified.',
                })
              }
            >
              Secondary
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                addToast({
                  variant: 'info',
                  title: 'Info Toast',
                  message: 'Ghost button & info toast verified.',
                })
              }
            >
              Ghost
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                addToast({
                  variant: 'danger',
                  title: 'Validation Alert',
                  message: 'Danger button & error toast verified.',
                })
              }
            >
              Danger
            </Button>
          </div>
        </Card>

        <Card
          title="Loading States"
          subtitle="Spinner & Skeleton placeholders"
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowSkeleton((v) => !v)}
            >
              {showSkeleton ? 'Show Loaded' : 'Preview Skeleton'}
            </Button>
          }
        >
          {showSkeleton ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <Skeleton width="65%" height="18px" />
              <Skeleton width="100%" height="14px" />
              <Skeleton width="85%" height="14px" />
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <Spinner />
              <Spinner size="lg" />
              <span className="text-muted" style={{ fontSize: '0.85rem' }}>
                Reusable spinners &amp; shimmer skeletons ready for async data.
              </span>
            </div>
          )}
        </Card>
      </div>

      {/* Reusable Table + Search Input */}
      <Card
        title="Reusable Table & Input Component"
        subtitle="Sample ledger preview (static foundation data)"
        action={
          <div style={{ width: 240 }}>
            <Input
              icon={Search}
              placeholder="Filter by customer or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      >
        <Table columns={columns} data={filteredLedger} emptyMessage="No matching ledger entries." />
      </Card>

      {/* Reusable Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Crystal Counter Modal"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              icon={CheckCircle2}
              onClick={() => {
                setModalOpen(false);
                addToast({
                  variant: 'success',
                  title: 'Confirmed',
                  message: 'Modal interaction completed cleanly.',
                });
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p className="text-muted" style={{ fontSize: '0.9rem' }}>
            This reusable modal supports keyboard Escape closing, backdrop click dismissal, and
            custom footer actions.
          </p>
          <Input label="Sample Shopkeeper Note" placeholder="e.g., Monthly Kirana Khata" />
        </div>
      </Modal>
    </div>
  );
}
