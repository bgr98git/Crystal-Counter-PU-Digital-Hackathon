import { useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  Edit3,
  IndianRupee,
  FileDown,
  ArrowLeft,
  Phone,
  MapPin,
} from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Badge,
  Modal,
  Table,
  LoadingState,
} from '../components';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import {
  createCustomer,
  recordCustomerPayment,
  updateCustomer,
} from '../services/shopService';
import { computeCustomerLedger } from '../utils/billingMath';
import { formatINR, formatShortDate } from '../utils/formatters';
import { generateCustomerStatementPDF } from '../utils/pdfGenerator';

export function CustomersUdharPage({ customers = [], bills = [], payments = [], loading }) {
  const { activeShop } = useAuth();
  const { addToast } = useToast();
  const shopId = activeShop?.shopId;

  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [customerForm, setCustomerForm] = useState({
    name: '',
    phone: '',
    address: '',
    openingBalance: '',
  });
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    method: 'Cash',
    note: '',
  });
  const [savingPayment, setSavingPayment] = useState(false);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const selectedLedger = useMemo(() => {
    if (!selectedCustomer) return null;
    const custBills = bills.filter((b) => b.customerId === selectedCustomer.id);
    const custPayments = payments.filter((p) => p.customerId === selectedCustomer.id);
    return computeCustomerLedger({
      openingBalance: selectedCustomer.openingBalance || 0,
      bills: custBills,
      payments: custPayments,
    });
  }, [selectedCustomer, bills, payments]);

  const openAddCustomer = () => {
    setEditingCustomer(null);
    setCustomerForm({ name: '', phone: '', address: '', openingBalance: '' });
    setCustomerModalOpen(true);
  };

  const openEditCustomer = (customer) => {
    setEditingCustomer(customer);
    setCustomerForm({
      name: customer.name || '',
      phone: customer.phone || '',
      address: customer.address || '',
      openingBalance: String(customer.openingBalance || 0),
    });
    setCustomerModalOpen(true);
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    if (!customerForm.name.trim()) {
      addToast({ variant: 'danger', title: 'Required', message: 'Customer name is required.' });
      return;
    }
    setSavingCustomer(true);
    try {
      if (editingCustomer) {
        await updateCustomer(shopId, editingCustomer.id, customerForm);
        addToast({ variant: 'success', title: 'Updated', message: 'Customer details updated.' });
      } else {
        const created = await createCustomer(shopId, customerForm);
        addToast({ variant: 'success', title: 'Customer Added', message: `${created.name} added.` });
      }
      setCustomerModalOpen(false);
    } catch (err) {
      addToast({ variant: 'danger', title: 'Error', message: err.message });
    } finally {
      setSavingCustomer(false);
    }
  };

  const openRecordPayment = () => {
    if (!selectedCustomer) return;
    setPaymentForm({
      amount:
        selectedCustomer.outstandingBalance > 0
          ? String(selectedCustomer.outstandingBalance)
          : '',
      method: 'Cash',
      note: '',
    });
    setPaymentModalOpen(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!selectedCustomer || savingPayment) return;
    const amt = Number(paymentForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      addToast({
        variant: 'danger',
        title: 'Invalid Amount',
        message: 'Enter a valid payment amount greater than zero.',
      });
      return;
    }

    setSavingPayment(true);
    try {
      const submissionId = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await recordCustomerPayment(shopId, {
        customerId: selectedCustomer.id,
        amount: amt,
        method: paymentForm.method,
        note: paymentForm.note,
        submissionId,
      });
      addToast({
        variant: 'success',
        title: 'Payment Recorded',
        message: `${formatINR(amt)} received from ${selectedCustomer.name}.`,
      });
      setPaymentModalOpen(false);
    } catch (err) {
      addToast({ variant: 'danger', title: 'Payment Failed', message: err.message });
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) {
    return <LoadingState label="Loading customers & Udhar ledger..." />;
  }

  if (selectedCustomer && selectedLedger) {
    const ledgerColumns = [
      {
        key: 'dateMs',
        label: 'Date',
        render: (val) => <span className="text-muted">{val ? formatShortDate(val) : '—'}</span>,
      },
      {
        key: 'type',
        label: 'Type',
        render: (val) => (
          <Badge variant={val === 'Payment' ? 'success' : val === 'Bill' ? 'brand' : 'warning'}>
            {val}
          </Badge>
        ),
      },
      { key: 'description', label: 'Details' },
      {
        key: 'debit',
        label: 'Purchase (+)',
        render: (val) => (
          <span className="font-mono">{val > 0 ? formatINR(val) : '—'}</span>
        ),
      },
      {
        key: 'credit',
        label: 'Payment (-)',
        render: (val) => (
          <span className="font-mono text-success">{val > 0 ? formatINR(val) : '—'}</span>
        ),
      },
      {
        key: 'balance',
        label: 'Balance',
        render: (val) => <span className="font-mono text-gold">{formatINR(val)}</span>,
      },
    ];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <Button
            variant="ghost"
            icon={ArrowLeft}
            onClick={() => setSelectedCustomerId(null)}
          >
            All Customers
          </Button>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              size="sm"
              icon={Edit3}
              onClick={() => openEditCustomer(selectedCustomer)}
            >
              Edit
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={FileDown}
              onClick={() =>
                generateCustomerStatementPDF(selectedCustomer, selectedLedger, activeShop)
              }
            >
              Download Statement
            </Button>
            <Button size="sm" icon={IndianRupee} onClick={openRecordPayment}>
              Record Payment
            </Button>
          </div>
        </div>

        <Card glow>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '1rem',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>{selectedCustomer.name}</h2>
              <div
                className="text-muted"
                style={{ display: 'flex', gap: '1rem', marginTop: '0.35rem', fontSize: '0.85rem', flexWrap: 'wrap' }}
              >
                {selectedCustomer.phone && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Phone size={14} /> {selectedCustomer.phone}
                  </span>
                )}
                {selectedCustomer.address && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <MapPin size={14} /> {selectedCustomer.address}
                  </span>
                )}
              </div>
            </div>
            <Badge variant={selectedCustomer.outstandingBalance > 0 ? 'warning' : 'success'}>
              {selectedCustomer.outstandingBalance > 0 ? 'Udhar Pending' : 'Settled'}
            </Badge>
          </div>

          <div className="cc-kpi-grid" style={{ marginTop: '1.25rem' }}>
            <div className="cc-udhar-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <span className="text-subtle" style={{ fontSize: '0.75rem' }}>Opening Balance</span>
              <span className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {formatINR(selectedLedger.openingBalance)}
              </span>
            </div>
            <div className="cc-udhar-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <span className="text-subtle" style={{ fontSize: '0.75rem' }}>Total Purchases</span>
              <span className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {formatINR(selectedLedger.totalPurchases)}
              </span>
            </div>
            <div className="cc-udhar-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <span className="text-subtle" style={{ fontSize: '0.75rem' }}>Total Payments</span>
              <span className="font-mono text-success" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {formatINR(selectedLedger.totalPayments)}
              </span>
            </div>
            <div className="cc-udhar-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <span className="text-subtle" style={{ fontSize: '0.75rem' }}>Outstanding Udhar</span>
              <span className="font-mono text-gold" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {formatINR(selectedCustomer.outstandingBalance)}
              </span>
            </div>
          </div>
        </Card>

        <Card title="Complete Customer Ledger" subtitle="Chronological bills, payments, and running balance">
          <Table columns={ledgerColumns} data={selectedLedger.entries} />
        </Card>

        <Modal
          isOpen={paymentModalOpen}
          onClose={() => setPaymentModalOpen(false)}
          title={`Record Payment — ${selectedCustomer.name}`}
          footer={
            <>
              <Button variant="ghost" onClick={() => setPaymentModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="record-payment-form" disabled={savingPayment}>
                {savingPayment ? 'Recording...' : 'Confirm Payment'}
              </Button>
            </>
          }
        >
          <form
            id="record-payment-form"
            onSubmit={handleRecordPayment}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
          >
            <Input
              label="Amount Received (₹) *"
              type="number"
              min="1"
              step="0.01"
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm((f) => ({ ...f, amount: e.target.value }))}
            />
            <div className="cc-field">
              <label className="cc-field__label" htmlFor="pay-method">
                Payment Method
              </label>
              <select
                id="pay-method"
                className="cc-input"
                value={paymentForm.method}
                onChange={(e) => setPaymentForm((f) => ({ ...f, method: e.target.value }))}
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
              </select>
            </div>
            <Input
              label="Note (Optional)"
              placeholder="e.g., Partial Udhar settlement"
              value={paymentForm.note}
              onChange={(e) => setPaymentForm((f) => ({ ...f, note: e.target.value }))}
            />
          </form>
        </Modal>
      </div>
    );
  }

  const customerColumns = [
    {
      key: 'name',
      label: 'Customer',
      render: (val, row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{val}</div>
          {row.phone && (
            <div className="text-subtle" style={{ fontSize: '0.75rem' }}>
              {row.phone}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'totalPurchases',
      label: 'Total Purchases',
      render: (val) => <span className="font-mono">{formatINR(val || 0)}</span>,
    },
    {
      key: 'totalPayments',
      label: 'Total Paid',
      render: (val) => <span className="font-mono text-success">{formatINR(val || 0)}</span>,
    },
    {
      key: 'outstandingBalance',
      label: 'Outstanding Udhar',
      render: (val) => (
        <Badge variant={val > 0 ? 'warning' : 'success'}>
          <span className="font-mono">{formatINR(val || 0)}</span>
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, row) => (
        <div style={{ display: 'flex', gap: '0.45rem' }}>
          <Button size="sm" variant="secondary" onClick={() => setSelectedCustomerId(row.id)}>
            Ledger
          </Button>
          <Button size="sm" variant="ghost" onClick={() => openEditCustomer(row)}>
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <Card
        title="Customers & Digital Udhar"
        subtitle={`${customers.length} customer(s) in ${activeShop?.name || 'your shop'}`}
        action={
          <Button icon={UserPlus} size="sm" onClick={openAddCustomer}>
            Add Customer
          </Button>
        }
        glow
      >
        <div style={{ marginBottom: '1rem', maxWidth: 340 }}>
          <Input
            icon={Search}
            placeholder="Search by customer name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <Table
          columns={customerColumns}
          data={filteredCustomers}
          emptyMessage="No customers yet. Add your first customer or create a bill!"
        />
      </Card>

      <Modal
        isOpen={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        title={editingCustomer ? 'Edit Customer' : 'Add New Customer'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCustomerModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="customer-form" disabled={savingCustomer}>
              {savingCustomer ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}
            </Button>
          </>
        }
      >
        <form
          id="customer-form"
          onSubmit={handleSaveCustomer}
          style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}
        >
          <Input
            label="Customer Name *"
            placeholder="e.g., Rameshbhai Patel"
            value={customerForm.name}
            onChange={(e) => setCustomerForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Input
            label="Phone Number"
            type="tel"
            placeholder="e.g., 9876543210"
            value={customerForm.phone}
            onChange={(e) => setCustomerForm((f) => ({ ...f, phone: e.target.value }))}
          />
          <Input
            label="Address (Optional)"
            placeholder="e.g., Main Bazaar"
            value={customerForm.address}
            onChange={(e) => setCustomerForm((f) => ({ ...f, address: e.target.value }))}
          />
          {!editingCustomer && (
            <Input
              label="Opening Udhar Balance (₹)"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={customerForm.openingBalance}
              onChange={(e) =>
                setCustomerForm((f) => ({ ...f, openingBalance: e.target.value }))
              }
            />
          )}
        </form>
      </Modal>
    </div>
  );
}
