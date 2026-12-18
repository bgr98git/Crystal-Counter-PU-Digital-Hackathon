import { useMemo, useState } from 'react';
import { FileDown } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Card, Input, Badge, Table, Button, LoadingState } from '../components';
import { useAuth } from '../hooks/useAuth';
import { computeCustomerLedger, roundCurrency, toDateMs } from '../utils/billingMath';
import { formatINR, formatShortDate } from '../utils/formatters';
import { generateBillPDF, generateCustomerStatementPDF } from '../utils/pdfGenerator';

const NOW_DATE = new Date();
const START_TODAY_MS = new Date(NOW_DATE.getFullYear(), NOW_DATE.getMonth(), NOW_DATE.getDate()).getTime();
const START_MONTH_MS = new Date(NOW_DATE.getFullYear(), NOW_DATE.getMonth(), 1).getTime();
const START_YEAR_MS = new Date(NOW_DATE.getFullYear(), 0, 1).getTime();

export function ReportsPage({ customers = [], bills = [], payments = [], loading }) {
  const { activeShop } = useAuth();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filteredData = useMemo(() => {
    const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : 0;
    const toMs = toDate ? new Date(`${toDate}T23:59:59`).getTime() : Infinity;

    const inRange = (docItem) => {
      const ms = toDateMs(docItem.createdAt);
      if (!ms) return !fromDate && !toDate;
      return ms >= fromMs && ms <= toMs;
    };

    const rangeBills = bills.filter(inRange);
    const rangePayments = payments.filter(inRange);

    const sumBills = (arr) =>
      roundCurrency(arr.reduce((s, b) => s + (Number(b.grandTotal) || 0), 0));

    const dailySales = sumBills(bills.filter((b) => toDateMs(b.createdAt) >= START_TODAY_MS));
    const monthlySales = sumBills(bills.filter((b) => toDateMs(b.createdAt) >= START_MONTH_MS));
    const yearlySales = sumBills(bills.filter((b) => toDateMs(b.createdAt) >= START_YEAR_MS));

    const cashCollected = roundCurrency(
      rangePayments
        .filter((p) => p.method === 'Cash')
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );
    const upiCollected = roundCurrency(
      rangePayments
        .filter((p) => p.method === 'UPI')
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );
    const paymentsReceived = roundCurrency(cashCollected + upiCollected);

    const pendingUdhar = roundCurrency(
      customers.reduce((s, c) => s + Math.max(0, Number(c.outstandingBalance) || 0), 0)
    );

    const topCustomers = [...customers]
      .sort((a, b) => (Number(b.totalPurchases) || 0) - (Number(a.totalPurchases) || 0))
      .slice(0, 5);

    const methodChart = [
      { name: 'Cash', amount: cashCollected },
      { name: 'UPI', amount: upiCollected },
      { name: 'Pending Udhar', amount: pendingUdhar },
    ];

    return {
      dailySales,
      monthlySales,
      yearlySales,
      rangeBills,
      cashCollected,
      upiCollected,
      paymentsReceived,
      pendingUdhar,
      topCustomers,
      methodChart,
    };
  }, [bills, payments, customers, fromDate, toDate]);

  if (loading) {
    return <LoadingState label="Generating live reports from Firestore..." />;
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
        <span className="text-muted">{val ? formatShortDate(toDateMs(val)) : '—'}</span>
      ),
    },
    {
      key: 'grandTotal',
      label: 'Amount',
      render: (val) => <span className="font-mono">{formatINR(val)}</span>,
    },
    { key: 'paymentMethod', label: 'Method' },
    {
      key: 'pdf',
      label: 'PDF',
      render: (_, row) => (
        <Button
          size="sm"
          variant="ghost"
          icon={FileDown}
          onClick={() => generateBillPDF(row, activeShop)}
        >
          PDF
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Date Filter */}
      <Card title="Reports & Financial Ledger" subtitle="Filter transactions by date range" glow>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: '1rem',
            alignItems: 'end',
          }}
        >
          <Input
            label="From Date"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
          <Input
            label="To Date"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
          <Button
            variant="secondary"
            onClick={() => {
              setFromDate('');
              setToDate('');
            }}
          >
            Reset Filter
          </Button>
        </div>
      </Card>

      {/* Sales Period KPIs */}
      <div className="cc-kpi-grid">
        <Card interactive>
          <span className="text-muted" style={{ fontSize: '0.82rem' }}>Daily Sales (Today)</span>
          <div className="font-mono text-gold" style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>
            {formatINR(filteredData.dailySales)}
          </div>
        </Card>
        <Card interactive>
          <span className="text-muted" style={{ fontSize: '0.82rem' }}>Monthly Sales</span>
          <div className="font-mono" style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>
            {formatINR(filteredData.monthlySales)}
          </div>
        </Card>
        <Card interactive>
          <span className="text-muted" style={{ fontSize: '0.82rem' }}>Yearly Sales</span>
          <div className="font-mono" style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>
            {formatINR(filteredData.yearlySales)}
          </div>
        </Card>
        <Card interactive>
          <span className="text-muted" style={{ fontSize: '0.82rem' }}>Payments Received</span>
          <div className="font-mono text-success" style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>
            {formatINR(filteredData.paymentsReceived)}
          </div>
          <div className="text-subtle" style={{ fontSize: '0.74rem', marginTop: 4 }}>
            Cash {formatINR(filteredData.cashCollected)} • UPI {formatINR(filteredData.upiCollected)}
          </div>
        </Card>
      </div>

      {/* Chart + Top Customers */}
      <div className="cc-dashboard-main-grid">
        <Card title="Collections vs Pending Udhar" subtitle="Cash, UPI, and Outstanding Credit">
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filteredData.methodChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(244, 229, 201, 0.08)" vertical={false} />
                <XAxis dataKey="name" stroke="rgba(244, 229, 201, 0.6)" fontSize={12} />
                <YAxis stroke="rgba(244, 229, 201, 0.6)" fontSize={12} />
                <Tooltip />
                <Bar dataKey="amount" fill="#E7AD49" radius={[8, 8, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Top Customers & Statements" subtitle="Download customer-wise PDF statements">
          {filteredData.topCustomers.length === 0 ? (
            <p className="text-muted" style={{ fontSize: '0.88rem' }}>
              No customer records yet.
            </p>
          ) : (
            <div className="cc-udhar-list">
              {filteredData.topCustomers.map((c) => (
                <div key={c.id} className="cc-udhar-item">
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div className="text-subtle" style={{ fontSize: '0.75rem' }}>
                      Purchases: <span className="font-mono">{formatINR(c.totalPurchases || 0)}</span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={FileDown}
                    onClick={() => {
                      const ledger = computeCustomerLedger({
                        openingBalance: c.openingBalance || 0,
                        bills: bills.filter((b) => b.customerId === c.id),
                        payments: payments.filter((p) => p.customerId === c.id),
                      });
                      generateCustomerStatementPDF(c, ledger, activeShop);
                    }}
                  >
                    Statement
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Filtered Bills */}
      <Card
        title="Bills in Selected Range"
        action={<Badge variant="brand">{filteredData.rangeBills.length} Bills</Badge>}
      >
        <Table
          columns={billColumns}
          data={filteredData.rangeBills}
          emptyMessage="No bills found for this date range."
        />
      </Card>
    </div>
  );
}
