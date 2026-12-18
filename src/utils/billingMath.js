export function roundCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function calculateLineTotal(quantity, unitPrice) {
  const q = Number(quantity) || 0;
  const p = Number(unitPrice) || 0;
  if (q < 0 || p < 0) return 0;
  return roundCurrency(q * p);
}

export function calculateBillTotals({
  items = [],
  discount = 0,
  paymentMethod = 'Cash',
  amountPaid,
}) {
  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + calculateLineTotal(item.quantity, item.unitPrice), 0)
  );
  const rawDiscount = Math.max(0, Number(discount) || 0);
  const discountAmount = roundCurrency(Math.min(rawDiscount, subtotal));
  const grandTotal = roundCurrency(Math.max(0, subtotal - discountAmount));

  let paidAmount;
  if (amountPaid === '' || amountPaid === null || amountPaid === undefined) {
    paidAmount = paymentMethod === 'Udhar' ? 0 : grandTotal;
  } else {
    paidAmount = roundCurrency(Math.min(Math.max(0, Number(amountPaid) || 0), grandTotal));
  }

  const udharAmount = roundCurrency(Math.max(0, grandTotal - paidAmount));

  let status = 'Paid';
  if (paidAmount <= 0 && grandTotal > 0) {
    status = 'Udhar';
  } else if (udharAmount > 0) {
    status = 'Partial';
  }

  return {
    subtotal,
    discountAmount,
    grandTotal,
    paidAmount,
    udharAmount,
    status,
  };
}

export function toDateMs(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

export function computeCustomerLedger({ openingBalance = 0, bills = [], payments = [] }) {
  const opening = roundCurrency(Number(openingBalance) || 0);

  const billEntries = bills.map((bill) => ({
    id: `bill-${bill.id}`,
    dateMs: toDateMs(bill.createdAt),
    type: 'Bill',
    reference: bill.billNumber || bill.id,
    description: `${bill.items?.length || 0} item(s) • ${bill.paymentMethod || 'Cash'}`,
    debit: roundCurrency(bill.grandTotal),
    credit: 0,
  }));

  const paymentEntries = payments.map((payment) => ({
    id: `pay-${payment.id}`,
    dateMs: toDateMs(payment.createdAt),
    type: 'Payment',
    reference: payment.method || 'Cash',
    description: payment.note || 'Payment received',
    debit: 0,
    credit: roundCurrency(payment.amount),
  }));

  const combined = [...billEntries, ...paymentEntries].sort((a, b) => a.dateMs - b.dateMs);

  let running = opening;
  const entries = [
    {
      id: 'opening',
      dateMs: 0,
      type: 'Opening',
      reference: 'OPENING',
      description: 'Opening Balance',
      debit: opening > 0 ? opening : 0,
      credit: 0,
      balance: running,
    },
    ...combined.map((entry) => {
      running = roundCurrency(running + entry.debit - entry.credit);
      return { ...entry, balance: running };
    }),
  ];

  const totalPurchases = roundCurrency(
    bills.reduce((sum, b) => sum + (Number(b.grandTotal) || 0), 0)
  );
  const totalPayments = roundCurrency(
    payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
  );

  return {
    entries,
    openingBalance: opening,
    totalPurchases,
    totalPayments,
    closingBalance: running,
  };
}

export function generateBillNumber(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `CC-${y}${m}${d}-${rand}`;
}
