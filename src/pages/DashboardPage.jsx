import { useMemo } from 'react';
import {
  Mic,
  IndianRupee,
  Receipt,
  BookOpenCheck,
  Users,
  Wallet,
  Smartphone,
  ArrowUpRight,
  Plus,
  UserPlus,
  BarChart3,
  Download,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Button, Card, Badge, Table, LoadingState } from '../components';
import { useAuth } from '../hooks/useAuth';
import { formatINR, formatShortDate } from '../utils/formatters';
import { roundCurrency, toDateMs } from '../utils/billingMath';
import { generateBillPDF } from '../utils/pdfGenerator';

const TODAY_START = new Date();
TODAY_START.setHours(0, 0, 0, 0);

function SalesTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: 'var(--bg-sidebar)',
        border: 'var(--border-accent)',
        borderRadius: 'var(--radius-md)',
        padding: '0.55rem 0.8rem',
        boxShadow: 'var(--shadow-md)',
      }}
    >
      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
        {label}
      </div>
      <div className="font-mono text-gold" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
        {formatINR(payload[0].value)}
      </div>
    </div>
  );
}

export function DashboardPage({
  customers = [],
  bills = [],
  payments = [],
  loading,
  error,
  onNavigate,
}) {
  const { activeShop } = useAuth();

  const stats = useMemo(() => {
    const todayMs = TODAY_START.getTime();

    const todaysBills = bills.filter((b) => toDateMs(b.createdAt) >= todayMs);
    const todaysSales = roundCurrency(
      todaysBills.reduce((sum, b) => sum + (Number(b.grandTotal) || 0), 0)
    );

    const pendingUdhar = roundCurrency(
      customers.reduce(
        (sum, c) => sum + Math.max(0, Number(c.outstandingBalance) || 0),
        0
      )
    );

    const cashCollections = roundCurrency(
      payments
        .filter((p) => p.method === 'Cash')
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    );

    const upiCollections = roundCurrency(
      payments
        .filter((p) => p.method === 'UPI')
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    );

    // Build last 7 days chart from actual Firestore bills
    const chartData = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(TODAY_START);
      d.setDate(d.getDate() - i);
      const dayStart = d.getTime();
      const dayEnd = dayStart + 86400000;
      const daySales = roundCurrency(
        bills
          .filter((b) => {
            const ms = toDateMs(b.createdAt);
            return ms >= dayStart && ms < dayEnd;
          })
          .reduce((sum, b) => sum + (Number(b.grandTotal) || 0), 0)
      );
      chartData.push({
        day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        sales: daySales,
      });
    }

    const pendingCustomers = customers
      .filter((c) => (Number(c.outstandingBalance) || 0) > 0)
      .sort((a, b) => (b.outstandingBalance || 0) - (a.outstandingBalance || 0))
      .slice(0, 5);

    return {
      todaysSales,
      todaysBillsCount: todaysBills.length,
      totalBillsCount: bills.length,
      totalCustomersCount: customers.length,
      pendingUdhar,
      cashCollections,
      upiCollections,
      chartData,
      pendingCustomers,
      recentBills: bills.slice(0, 6),
    };
  }, [bills, customers, payments]);

  if (loading) {
    return <LoadingState label="Loading your shop's live accounts..." />;
  }

  const billColumns = [
    {
      key: 'billNumber',
      label: 'Bill #',
      render: (val, row) => <span className="font-mono text-gold">{val || row.id}</span>,
    },
    { key: 'customerName', label: 'Customer' },
    {
      key: 'createdAt',
      label: 'Date',
      render: (val) => (
        <span className="text-muted">{val ? formatShortDate(toDateMs(val)) : 'Just now'}</span>
      ),
    },
    {
      key: 'grandTotal',
      label: 'Total',
      render: (val) => <span className="font-mono">{formatINR(val)}</span>,
    },
    {
      key: 'paymentMethod',
      label: 'Method',
      render: (val) => <span className="text-muted">{val}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => (
        <Badge variant={val === 'Paid' ? 'success' : val === 'Partial' ? 'warning' : 'danger'}>
          {val}
        </Badge>
      ),
    },
    {
      key: 'pdf',
      label: 'Receipt',
      render: (_, row) => (
        <Button
          size="sm"
          variant="ghost"
          icon={Download}
          onClick={() => generateBillPDF(row, activeShop)}
        >
          PDF
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {error && (
        <div className="cc-alert cc-alert--error">
          <span>{error}</span>
        </div>
      )}

      {/* Munim Ji Voice-First Welcome Hero */}
      <section className="cc-voice-hero" aria-label="Munim Ji Welcome">
        <div className="cc-munim-stage">
          <div className="cc-munim-showcase">
            <img src="/assets/munimji.jpg" alt="Munim Ji — your digital employee" />
          </div>
          <div className="cc-online-pill">
            <span className="cc-online-dot" />
            <span>Munim Ji Online • {activeShop?.name || 'Ready'}</span>
          </div>
        </div>

        <div className="cc-hero-copy">
          <div>
            <div className="text-gold" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
              Meet Munim Ji, your digital employee
            </div>
            <h2 style={{ fontSize: 'clamp(1.5rem, 2.4vw, 2.1rem)', fontWeight: 800, marginTop: 4 }}>
              Namaste, {activeShop?.ownerName || 'Seth Ji'}! 🙏
            </h2>
            <p className="gradient-text" style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: 4 }}>
              Main hoon aapka Munim Ji!
            </p>
            <p className="text-muted" style={{ fontSize: '0.94rem', marginTop: 6 }}>
              Aaj dukaan ka hisaab mujhe sambhalne dijiye. Tap below to speak a bill in Gujarati,
              Hindi, or English.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="cc-mic-btn"
              onClick={() => onNavigate('new-bill')}
            >
              <Mic size={20} />
              <span>Tap to Talk to Munim Ji</span>
            </button>
            <Button
              variant="secondary"
              size="lg"
              icon={Plus}
              onClick={() => onNavigate('new-bill')}
            >
              Manual Bill
            </Button>
          </div>

          <div className="cc-quick-actions">
            <Button variant="ghost" size="sm" icon={Plus} onClick={() => onNavigate('new-bill')}>
              Create Bill
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={UserPlus}
              onClick={() => onNavigate('customers-udhar')}
            >
              Customers &amp; Udhar
            </Button>
            <Button variant="ghost" size="sm" icon={BarChart3} onClick={() => onNavigate('reports')}>
              View Reports
            </Button>
          </div>
        </div>
      </section>

      {/* Live Firestore KPI Cards */}
      <div className="cc-kpi-grid">
        <Card interactive glow>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.82rem' }}>Today&apos;s Sales</span>
            <IndianRupee size={16} className="text-gold" />
          </div>
          <div className="font-mono" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6 }}>
            {formatINR(stats.todaysSales)}
          </div>
          <div style={{ marginTop: 8 }}>
            <Badge variant="success">{stats.todaysBillsCount} bill(s) today</Badge>
          </div>
        </Card>

        <Card interactive>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.82rem' }}>Pending Udhar</span>
            <BookOpenCheck size={16} className="text-orange" />
          </div>
          <div className="font-mono" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6 }}>
            {formatINR(stats.pendingUdhar)}
          </div>
          <div style={{ marginTop: 8 }}>
            <Badge variant="warning">{stats.pendingCustomers.length} customer(s) due</Badge>
          </div>
        </Card>

        <Card interactive>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.82rem' }}>Total Bills</span>
            <Receipt size={16} className="text-gold" />
          </div>
          <div className="font-mono" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6 }}>
            {stats.totalBillsCount}
          </div>
          <div style={{ marginTop: 8 }}>
            <Badge variant="brand">Cash: {formatINR(stats.cashCollections)}</Badge>
          </div>
        </Card>

        <Card interactive>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.82rem' }}>Total Customers</span>
            <Users size={16} className="text-gold" />
          </div>
          <div className="font-mono" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6 }}>
            {stats.totalCustomersCount}
          </div>
          <div style={{ marginTop: 8 }}>
            <Badge variant="success">UPI: {formatINR(stats.upiCollections)}</Badge>
          </div>
        </Card>
      </div>

      {/* Collections Breakdown */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1rem',
        }}
      >
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Wallet size={20} className="text-gold" />
            <div>
              <div className="text-subtle" style={{ fontSize: '0.76rem' }}>Total Cash Collected</div>
              <div className="font-mono" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                {formatINR(stats.cashCollections)}
              </div>
            </div>
          </div>
        </Card>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Smartphone size={20} className="text-success" />
            <div>
              <div className="text-subtle" style={{ fontSize: '0.76rem' }}>Total UPI Collected</div>
              <div className="font-mono text-success" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                {formatINR(stats.upiCollections)}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Recent Bills */}
      <Card
        title="Recent Bills & Transactions"
        subtitle="Real-time records from Cloud Firestore"
        action={
          <Button variant="ghost" size="sm" onClick={() => onNavigate('new-bill')}>
            New Bill <ArrowUpRight size={14} />
          </Button>
        }
      >
        <Table
          columns={billColumns}
          data={stats.recentBills}
          emptyMessage="No bills created yet. Tap 'Tap to Talk to Munim Ji' to create your first bill!"
        />
      </Card>

      {/* Sales Overview Chart & Pending Customer Payments */}
      <div className="cc-dashboard-main-grid">
        <Card title="7-Day Sales Overview" subtitle="Calculated from your saved bills">
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.chartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="ccLiveSalesBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F28B24" />
                    <stop offset="100%" stopColor="#E7AD49" stopOpacity={0.7} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(244, 229, 201, 0.08)" vertical={false} />
                <XAxis
                  dataKey="day"
                  stroke="rgba(244, 229, 201, 0.55)"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="rgba(244, 229, 201, 0.55)"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `₹${val}`}
                />
                <Tooltip content={<SalesTooltip />} cursor={{ fill: 'rgba(244, 229, 201, 0.04)' }} />
                <Bar dataKey="sales" fill="url(#ccLiveSalesBar)" radius={[8, 8, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Pending Customer Payments"
          subtitle="Customers with outstanding Udhar"
          action={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('customers-udhar')}>
              Manage <ArrowUpRight size={14} />
            </Button>
          }
        >
          {stats.pendingCustomers.length === 0 ? (
            <p className="text-muted" style={{ fontSize: '0.88rem', padding: '1rem 0' }}>
              All customer accounts are settled! Zero pending Udhar.
            </p>
          ) : (
            <div className="cc-udhar-list">
              {stats.pendingCustomers.map((c) => (
                <div key={c.id} className="cc-udhar-item">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{c.name}</div>
                    <div className="text-subtle" style={{ fontSize: '0.75rem' }}>
                      {c.phone || 'No phone'}
                    </div>
                  </div>
                  <Badge variant="warning">
                    <span className="font-mono">{formatINR(c.outstandingBalance)}</span>
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
