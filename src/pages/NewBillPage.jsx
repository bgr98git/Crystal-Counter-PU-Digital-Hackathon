import { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Eye,
  CheckCircle2,
  Download,
  Printer,
  Share2,
  AlertTriangle,
  Users,
} from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Badge,
  Modal,
  MunimVoiceAssistant,
} from '../components';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { confirmAndSaveBill, recordCustomerPayment } from '../services/shopService';
import { calculateBillTotals, calculateLineTotal, toDateMs } from '../utils/billingMath';
import { formatINR } from '../utils/formatters';
import { generateBillPDF } from '../utils/pdfGenerator';
import { getWhatsAppShareUrl } from '../utils/whatsappShare';

const UNITS = ['kg', 'gram', 'litre', 'piece', 'packet'];

function emptyItem() {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    quantity: 1,
    unit: 'kg',
    unitPrice: '',
  };
}

function findMatchingCustomers(spokenName, customers) {
  const q = String(spokenName || '').trim().toLowerCase();
  if (!q) return [];
  const exact = customers.filter((c) => (c.name || '').trim().toLowerCase() === q);
  if (exact.length > 0) return exact;
  return customers.filter((c) => {
    const cname = (c.name || '').trim().toLowerCase();
    return cname.includes(q) || q.includes(cname);
  });
}

function lookupRecentItemPrice(itemName, bills) {
  const q = String(itemName || '').trim().toLowerCase();
  if (!q || !Array.isArray(bills)) return null;
  for (const bill of bills) {
    const found = (bill.items || []).find(
      (it) => (it.name || '').trim().toLowerCase() === q && typeof it.unitPrice === 'number'
    );
    if (found) return found.unitPrice;
  }
  return null;
}

export function NewBillPage({ customers = [], bills = [], onBillCreated }) {
  const { activeShop } = useAuth();
  const { addToast } = useToast();
  const shopId = activeShop?.shopId;

  const [customerId, setCustomerId] = useState('new');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [ambiguousCustomers, setAmbiguousCustomers] = useState([]);
  const [items, setItems] = useState([emptyItem()]);
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [billSource, setBillSource] = useState('manual');
  const [aiClarification, setAiClarification] = useState('');

  const [previewOpen, setPreviewOpen] = useState(false);
  const [savingBill, setSavingBill] = useState(false);
  const [savedBill, setSavedBill] = useState(null);
  const [submissionId, setSubmissionId] = useState('');
  const [assistantExternalState, setAssistantExternalState] = useState(null);
  const [assistantExternalMessage, setAssistantExternalMessage] = useState('');

  const processedVoiceIdsRef = useRef(new Set());

  const totals = useMemo(
    () =>
      calculateBillTotals({
        items,
        discount,
        paymentMethod,
        amountPaid,
      }),
    [items, discount, paymentMethod, amountPaid]
  );

  const handleSelectCustomer = (nextId) => {
    setCustomerId(nextId);
    setAmbiguousCustomers([]);
    if (nextId === 'new') {
      setCustomerName('');
      setCustomerPhone('');
      return;
    }
    const found = customers.find((c) => c.id === nextId);
    if (found) {
      setCustomerName(found.name || '');
      setCustomerPhone(found.phone || '');
    }
  };

  const handleVoiceInterpreted = async (aiData, _transcript, requestId, speakMessage) => {
    if (!requestId || processedVoiceIdsRef.current.has(requestId)) {
      return;
    }
    processedVoiceIdsRef.current.add(requestId);

    setSavedBill(null);
    setAmbiguousCustomers([]);
    setAiClarification('');
    setBillSource('voice-ai');
    setAssistantExternalState(null);

    const matches = findMatchingCustomers(aiData.customerName, customers);

    // 1. Check Customer Udhar Intent
    if (aiData.intent === 'check_udhar') {
      if (matches.length === 1) {
        const cust = matches[0];
        const msg = `Seth Ji, ${cust.name} ka kul ${formatINR(cust.outstandingBalance || 0)} udhar baaki hai.`;
        setAssistantExternalState('completed');
        setAssistantExternalMessage(msg);
        speakMessage?.(msg);
        addToast({ variant: 'info', title: `${cust.name} Udhar`, message: msg });
      } else if (matches.length > 1) {
        setAmbiguousCustomers(matches);
        const msg = `Seth Ji, "${aiData.customerName}" naam ke ${matches.length} customers mile hain. Kripya sahi customer chunein.`;
        setAssistantExternalState('confirmation');
        setAssistantExternalMessage(msg);
      } else {
        const msg = aiData.customerName
          ? `Seth Ji, "${aiData.customerName}" naam ka koi customer nahi mila.`
          : 'Seth Ji, kripya customer ka naam batayein.';
        setAssistantExternalState('error');
        setAssistantExternalMessage(msg);
      }
      return;
    }

    // 2. Record Payment Intent
    if (aiData.intent === 'record_payment') {
      if (matches.length === 1 && aiData.paymentAmount > 0 && shopId) {
        const cust = matches[0];
        try {
          await recordCustomerPayment(shopId, {
            customerId: cust.id,
            amount: aiData.paymentAmount,
            method: aiData.paymentMethod === 'UPI' ? 'UPI' : 'Cash',
            note: 'Voice payment recorded via Munim Ji',
            submissionId: `vpay_${requestId}`,
          });
          const msg = `Ji Seth Ji, ${cust.name} ke account mein ${formatINR(
            aiData.paymentAmount
          )} payment jama kar di hai.`;
          setAssistantExternalState('completed');
          setAssistantExternalMessage(msg);
          speakMessage?.(msg);
          addToast({ variant: 'success', title: 'Payment Recorded', message: msg });
        } catch (err) {
          setAssistantExternalState('error');
          setAssistantExternalMessage(`Payment save nahi ho paya: ${err.message}`);
        }
        return;
      }

      const msg =
        matches.length > 1
          ? `Multiple customers match "${aiData.customerName}". Please select one in Customers & Udhar.`
          : 'Could not identify the customer or payment amount. Please record it in Customers & Udhar.';
      setAssistantExternalState('error');
      setAssistantExternalMessage(msg);
      return;
    }

    // 3. Create Bill Intent (Auto-populate + Auto-save if complete)
    let resolvedCustomerId = 'new';
    let resolvedCustomerName = aiData.customerName || '';
    let resolvedCustomerPhone = '';

    if (matches.length === 1) {
      resolvedCustomerId = matches[0].id;
      resolvedCustomerName = matches[0].name;
      resolvedCustomerPhone = matches[0].phone || '';
    } else if (matches.length > 1) {
      setAmbiguousCustomers(matches);
    }

    setCustomerId(resolvedCustomerId);
    setCustomerName(resolvedCustomerName);
    setCustomerPhone(resolvedCustomerPhone);

    const mappedItems =
      Array.isArray(aiData.items) && aiData.items.length > 0
        ? aiData.items.map((item, idx) => {
            const recentPrice =
              item.unitPrice !== null && item.unitPrice !== undefined
                ? item.unitPrice
                : lookupRecentItemPrice(item.name, bills);
            return {
              id: `${Date.now()}-${idx}`,
              name: item.name || '',
              quantity: item.quantity ?? 1,
              unit: UNITS.includes(item.unit) ? item.unit : 'kg',
              unitPrice:
                recentPrice !== null && recentPrice !== undefined ? String(recentPrice) : '',
            };
          })
        : [emptyItem()];

    setItems(mappedItems);

    const resolvedMethod = aiData.paymentMethod || 'Udhar';
    setPaymentMethod(resolvedMethod);

    const resolvedAmountPaid =
      aiData.amountPaid !== null && aiData.amountPaid !== undefined
        ? String(aiData.amountPaid)
        : resolvedMethod === 'Udhar'
          ? '0'
          : '';
    setAmountPaid(resolvedAmountPaid);

    const missingPriceItem = mappedItems.find((i) => i.name.trim() && i.unitPrice === '');
    const needsCustomerClarification = !resolvedCustomerName.trim() || matches.length > 1;

    if (missingPriceItem || needsCustomerClarification || mappedItems.every((i) => !i.name.trim())) {
      const q =
        missingPriceItem
          ? `Seth Ji, ${missingPriceItem.name} ka rate mujhe nahi mila. Kripya iska rate bata dijiye.`
          : matches.length > 1
            ? `Seth Ji, "${aiData.customerName}" naam ke ${matches.length} customers hain. Sahi customer chunein.`
            : aiData.clarificationQuestion || 'Please review the missing details below.';
      setAiClarification(q);
      setAssistantExternalState('confirmation');
      setAssistantExternalMessage(q);
      speakMessage?.(q);
      return;
    }

    // All details present -> Auto-save bill atomically!
    if (!shopId) return;
    setSavingBill(true);
    try {
      const created = await confirmAndSaveBill(
        shopId,
        {
          customerId: resolvedCustomerId,
          customerName: resolvedCustomerName,
          customerPhone: resolvedCustomerPhone,
          items: mappedItems,
          discount: 0,
          paymentMethod: resolvedMethod,
          amountPaid: resolvedAmountPaid,
          source: 'voice-ai',
        },
        `vbill_${requestId}`
      );

      setSavedBill(created);
      const reply =
        created.udharAmount > 0 && created.amountPaid === 0
          ? `Seth Ji, ${created.customerName} ka ${formatINR(
              created.grandTotal
            )} ka bill ban gaya hai. Poora amount udhar mein jod diya hai.`
          : `Seth Ji, ${created.customerName} ka ${formatINR(
              created.grandTotal
            )} ka bill ban gaya hai. Paid ${formatINR(created.amountPaid)}, Udhar ${formatINR(
              created.udharAmount
            )}.`;

      setAssistantExternalState('completed');
      setAssistantExternalMessage(reply);
      speakMessage?.(reply);
      addToast({
        variant: 'success',
        title: 'Bill Created Automatically',
        message: `Bill successfully created for ${created.customerName}. Total ${formatINR(
          created.grandTotal
        )}. Udhar ${formatINR(created.udharAmount)}.`,
      });
      onBillCreated?.(created);
    } catch (err) {
      setAssistantExternalState('error');
      setAssistantExternalMessage(`Bill save nahi ho paya: ${err.message}`);
      addToast({ variant: 'danger', title: 'Auto-Bill Failed', message: err.message });
    } finally {
      setSavingBill(false);
    }
  };

  const updateItem = (id, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const removeItem = (id) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  };

  const handleOpenPreview = (e) => {
    e.preventDefault();
    if (!customerName.trim()) {
      addToast({
        variant: 'danger',
        title: 'Customer Required',
        message: 'Please select an existing customer or enter a customer name.',
      });
      return;
    }

    const validItems = items.filter((i) => i.name.trim() && Number(i.quantity) > 0);
    if (validItems.length === 0) {
      addToast({
        variant: 'danger',
        title: 'Items Required',
        message: 'Add at least one item with quantity greater than 0.',
      });
      return;
    }

    const missingPriceItem = validItems.find(
      (i) => i.unitPrice === '' || Number(i.unitPrice) < 0 || Number.isNaN(Number(i.unitPrice))
    );
    if (missingPriceItem) {
      addToast({
        variant: 'warning',
        title: 'Price Missing',
        message: `Please enter the unit price for "${missingPriceItem.name}".`,
      });
      return;
    }

    setSubmissionId(`bill_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    setPreviewOpen(true);
  };

  const handleConfirmBill = async () => {
    if (savingBill || !shopId) return;
    setSavingBill(true);
    try {
      const created = await confirmAndSaveBill(
        shopId,
        {
          customerId,
          customerName,
          customerPhone,
          items,
          discount,
          paymentMethod,
          amountPaid,
          source: billSource,
        },
        submissionId
      );

      setPreviewOpen(false);
      setSavedBill(created);
      setAssistantExternalState('completed');
      setAssistantExternalMessage(
        `Seth Ji, ${created.customerName} ka ${formatINR(created.grandTotal)} ka bill ban gaya hai!`
      );
      addToast({
        variant: 'success',
        title: 'Bill Generated!',
        message: `Bill successfully created for ${created.customerName}. Total ${formatINR(
          created.grandTotal
        )}. Udhar ${formatINR(created.udharAmount)}.`,
      });
      onBillCreated?.(created);
    } catch (err) {
      addToast({
        variant: 'danger',
        title: 'Save Failed',
        message: err?.message || 'Could not save bill.',
      });
    } finally {
      setSavingBill(false);
    }
  };

  const handleResetForNewBill = () => {
    setSavedBill(null);
    setCustomerId('new');
    setCustomerName('');
    setCustomerPhone('');
    setAmbiguousCustomers([]);
    setItems([emptyItem()]);
    setDiscount('0');
    setPaymentMethod('Cash');
    setAmountPaid('');
    setBillSource('manual');
    setAiClarification('');
    setAssistantExternalState('ready');
    setAssistantExternalMessage('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <MunimVoiceAssistant
        externalState={assistantExternalState}
        externalMessage={assistantExternalMessage}
        onInterpretSuccess={handleVoiceInterpreted}
      />

      {/* Immediate Generated Bill Display */}
      {savedBill && (
        <Card
          title={`Bill Generated — ${savedBill.billNumber}`}
          subtitle={`Bill successfully created for ${savedBill.customerName}. Total ${formatINR(
            savedBill.grandTotal
          )}. Udhar ${formatINR(savedBill.udharAmount)}.`}
          action={<Badge variant={savedBill.status === 'Paid' ? 'success' : 'warning'}>{savedBill.status}</Badge>}
          glow
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                fontSize: '0.9rem',
              }}
            >
              <div>
                <strong>Customer:</strong> {savedBill.customerName}{' '}
                {savedBill.customerPhone ? `(${savedBill.customerPhone})` : ''}
              </div>
              <div className="text-muted">
                {toDateMs(savedBill.createdAt)
                  ? new Date(toDateMs(savedBill.createdAt)).toLocaleString('en-IN')
                  : 'Just now'}
              </div>
            </div>

            <div
              style={{
                background: 'var(--bg-input)',
                borderRadius: 'var(--radius-md)',
                padding: '0.85rem 1rem',
                border: 'var(--border-subtle)',
              }}
            >
              {(savedBill.items || []).map((it, idx) => (
                <div
                  key={`${it.name}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '0.3rem 0',
                    fontSize: '0.88rem',
                  }}
                >
                  <span>
                    {it.name} ({it.quantity} {it.unit} × {formatINR(it.unitPrice)})
                  </span>
                  <span className="font-mono text-gold">{formatINR(it.total)}</span>
                </div>
              ))}
              <div
                style={{
                  borderTop: 'var(--border-subtle)',
                  marginTop: '0.5rem',
                  paddingTop: '0.5rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  fontSize: '0.9rem',
                }}
              >
                <span>
                  Subtotal: <strong className="font-mono">{formatINR(savedBill.subtotal)}</strong>
                </span>
                <span>
                  Grand Total:{' '}
                  <strong className="font-mono text-gold">{formatINR(savedBill.grandTotal)}</strong>
                </span>
                <span>
                  Paid ({savedBill.paymentMethod}):{' '}
                  <strong className="font-mono text-success">{formatINR(savedBill.amountPaid)}</strong>
                </span>
                <span>
                  Remaining Udhar:{' '}
                  <strong className="font-mono text-orange">{formatINR(savedBill.udharAmount)}</strong>
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
              <Button icon={Download} onClick={() => generateBillPDF(savedBill, activeShop)}>
                Download PDF
              </Button>
              <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
                Print Bill
              </Button>
              <a
                href={getWhatsAppShareUrl(savedBill, activeShop)}
                target="_blank"
                rel="noopener noreferrer"
                className="cc-btn cc-btn--secondary cc-btn--md"
              >
                <Share2 size={16} />
                Share on WhatsApp
              </a>
              <Button variant="ghost" onClick={handleResetForNewBill}>
                New Bill
              </Button>
            </div>
          </div>
        </Card>
      )}

      {ambiguousCustomers.length > 1 && (
        <Card
          title="Multiple Matching Customers Found"
          subtitle="Select the correct customer for this bill"
        >
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            {ambiguousCustomers.map((c) => (
              <Button
                key={c.id}
                variant="secondary"
                size="sm"
                icon={Users}
                onClick={() => handleSelectCustomer(c.id)}
              >
                {c.name} {c.phone ? `(${c.phone})` : ''}
              </Button>
            ))}
          </div>
        </Card>
      )}

      {aiClarification && (
        <div className="cc-alert cc-alert--warning">
          <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>Munim Ji:</strong> {aiClarification}
          </span>
        </div>
      )}

      {/* Manual / Editable Bill Builder */}
      <form onSubmit={handleOpenPreview} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <Card
          title="Customer & Payment Details"
          subtitle="Select an existing customer or enter a new customer directly"
          action={<Badge variant="brand">{billSource === 'voice-ai' ? 'Voice Draft' : 'Manual Bill'}</Badge>}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '1rem',
            }}
          >
            <div className="cc-field">
              <label className="cc-field__label" htmlFor="bill-customer-select">
                Select Customer
              </label>
              <select
                id="bill-customer-select"
                className="cc-input"
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
              >
                <option value="new">+ New / Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Customer Name *"
              placeholder="e.g., Rameshbhai"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              disabled={customerId !== 'new'}
            />

            <Input
              label="Customer Phone (Optional)"
              type="tel"
              placeholder="e.g., 9876543210"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              disabled={customerId !== 'new'}
            />
          </div>
        </Card>

        <Card
          title="Bill Items"
          subtitle="Enter items, quantities, units, and prices manually (no inventory required)"
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={Plus}
              onClick={() => setItems((prev) => [...prev, emptyItem()])}
            >
              Add Item
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {items.map((item, idx) => {
              const lineTotal = calculateLineTotal(item.quantity, item.unitPrice);
              const missingPrice = item.name.trim() && item.unitPrice === '';
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(160px, 2fr) 90px 110px 120px 110px auto',
                    gap: '0.65rem',
                    alignItems: 'end',
                    padding: '0.75rem',
                    background: 'var(--bg-input)',
                    border: missingPrice
                      ? '1px solid rgba(231, 173, 73, 0.6)'
                      : 'var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                  }}
                  className="cc-bill-item-row"
                >
                  <Input
                    label={idx === 0 ? 'Item Name *' : undefined}
                    placeholder="e.g., Sugar / Chini"
                    value={item.name}
                    onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                  />
                  <Input
                    label={idx === 0 ? 'Qty *' : undefined}
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={item.quantity}
                    onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                  />
                  <div className="cc-field">
                    {idx === 0 && <label className="cc-field__label">Unit</label>}
                    <select
                      className="cc-input"
                      value={item.unit}
                      onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label={idx === 0 ? 'Unit Price (₹) *' : undefined}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Enter ₹"
                    value={item.unitPrice}
                    onChange={(e) => updateItem(item.id, 'unitPrice', e.target.value)}
                  />
                  <div style={{ paddingBottom: '0.55rem', textAlign: 'right' }}>
                    <div className="text-subtle" style={{ fontSize: '0.7rem' }}>
                      Total
                    </div>
                    <div className="font-mono text-gold" style={{ fontWeight: 700 }}>
                      {formatINR(lineTotal)}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeItem(item.id)}
                    aria-label="Remove item"
                  >
                    <Trash2 size={16} className="text-danger" />
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="Payment & Summary" glow>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '1rem',
              alignItems: 'end',
            }}
          >
            <Input
              label="Discount (₹)"
              type="number"
              min="0"
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />

            <div className="cc-field">
              <label className="cc-field__label" htmlFor="bill-pay-method">
                Payment Method
              </label>
              <select
                id="bill-pay-method"
                className="cc-input"
                value={paymentMethod}
                onChange={(e) => {
                  const m = e.target.value;
                  setPaymentMethod(m);
                  if (m === 'Udhar') setAmountPaid('0');
                  else setAmountPaid('');
                }}
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Udhar">Udhar (Credit)</option>
              </select>
            </div>

            <Input
              label="Amount Paid (₹) — Leave blank for full"
              type="number"
              min="0"
              step="0.01"
              placeholder={paymentMethod === 'Udhar' ? '0' : String(totals.grandTotal)}
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
            />
          </div>

          <div
            style={{
              marginTop: '1.25rem',
              paddingTop: '1rem',
              borderTop: 'var(--border-subtle)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
              <div>
                <div className="text-subtle" style={{ fontSize: '0.75rem' }}>Subtotal</div>
                <div className="font-mono" style={{ fontWeight: 600 }}>{formatINR(totals.subtotal)}</div>
              </div>
              <div>
                <div className="text-subtle" style={{ fontSize: '0.75rem' }}>Grand Total</div>
                <div className="font-mono text-gold" style={{ fontWeight: 800, fontSize: '1.25rem' }}>
                  {formatINR(totals.grandTotal)}
                </div>
              </div>
              <div>
                <div className="text-subtle" style={{ fontSize: '0.75rem' }}>Paid</div>
                <div className="font-mono text-success" style={{ fontWeight: 700 }}>
                  {formatINR(totals.paidAmount)}
                </div>
              </div>
              <div>
                <div className="text-subtle" style={{ fontSize: '0.75rem' }}>Udhar Added</div>
                <div className="font-mono text-orange" style={{ fontWeight: 700 }}>
                  {formatINR(totals.udharAmount)}
                </div>
              </div>
            </div>

            <Button type="submit" size="lg" icon={Eye}>
              Preview Bill
            </Button>
          </div>
        </Card>
      </form>

      {/* Bill Preview Modal */}
      <Modal
        isOpen={previewOpen}
        onClose={() => !savingBill && setPreviewOpen(false)}
        title="Confirm Bill Preview"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPreviewOpen(false)} disabled={savingBill}>
              Cancel
            </Button>
            <Button variant="secondary" onClick={() => setPreviewOpen(false)} disabled={savingBill}>
              Edit Bill
            </Button>
            <Button icon={CheckCircle2} onClick={handleConfirmBill} disabled={savingBill}>
              {savingBill ? 'Saving Bill...' : 'Confirm & Generate Bill'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.9rem' }}>
          <div>
            <strong>Customer:</strong> {customerName}{' '}
            {customerPhone ? `(${customerPhone})` : ''}
          </div>
          <div style={{ borderTop: 'var(--border-subtle)', paddingTop: '0.6rem' }}>
            {items
              .filter((i) => i.name.trim())
              .map((i) => (
                <div
                  key={i.id}
                  style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}
                >
                  <span>
                    {i.name} ({i.quantity} {i.unit} × {formatINR(i.unitPrice)})
                  </span>
                  <span className="font-mono">
                    {formatINR(calculateLineTotal(i.quantity, i.unitPrice))}
                  </span>
                </div>
              ))}
          </div>
          <div
            style={{
              borderTop: 'var(--border-subtle)',
              paddingTop: '0.6rem',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="text-muted">Subtotal</span>
              <span className="font-mono">{formatINR(totals.subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="text-muted">Discount</span>
              <span className="font-mono">-{formatINR(totals.discountAmount)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>Grand Total</span>
              <span className="font-mono text-gold">{formatINR(totals.grandTotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="text-muted">Paid ({paymentMethod})</span>
              <span className="font-mono text-success">{formatINR(totals.paidAmount)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="text-muted">Remaining Udhar</span>
              <span className="font-mono text-orange">{formatINR(totals.udharAmount)}</span>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
