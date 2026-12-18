import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  calculateBillTotals,
  calculateLineTotal,
  generateBillNumber,
  roundCurrency,
} from '../utils/billingMath';

function requireDb(shopId) {
  if (!db) throw new Error('Firestore is not initialized.');
  if (!shopId) throw new Error('Shop ID is missing.');
}

export function subscribeCustomers(shopId, onData, onError) {
  requireDb(shopId);
  const q = query(collection(db, 'shops', shopId, 'customers'), orderBy('name'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    (err) => onError?.(err)
  );
}

export function subscribeBills(shopId, onData, onError) {
  requireDb(shopId);
  const q = query(collection(db, 'shops', shopId, 'bills'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    (err) => onError?.(err)
  );
}

export function subscribePayments(shopId, onData, onError) {
  requireDb(shopId);
  const q = query(collection(db, 'shops', shopId, 'payments'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    (err) => onError?.(err)
  );
}

export async function createCustomer(shopId, data) {
  requireDb(shopId);
  const name = String(data.name || '').trim();
  const phone = String(data.phone || '').trim();
  const address = String(data.address || '').trim();
  const openingBalance = roundCurrency(Math.max(0, Number(data.openingBalance) || 0));

  if (!name) throw new Error('Customer name is required.');

  const ref = doc(collection(db, 'shops', shopId, 'customers'));
  const payload = {
    name,
    phone,
    address,
    openingBalance,
    totalPurchases: 0,
    totalPayments: 0,
    outstandingBalance: openingBalance,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(ref, payload);
  return { id: ref.id, ...payload };
}

export async function updateCustomer(shopId, customerId, data) {
  requireDb(shopId);
  const name = String(data.name || '').trim();
  if (!name) throw new Error('Customer name is required.');

  const ref = doc(db, 'shops', shopId, 'customers', customerId);
  await updateDoc(ref, {
    name,
    phone: String(data.phone || '').trim(),
    address: String(data.address || '').trim(),
    updatedAt: serverTimestamp(),
  });
}

export async function confirmAndSaveBill(shopId, billInput, submissionId) {
  requireDb(shopId);
  const billId = submissionId || doc(collection(db, 'shops', shopId, 'bills')).id;
  const billRef = doc(db, 'shops', shopId, 'bills', billId);

  const normalizedItems = (billInput.items || [])
    .filter((item) => item.name?.trim() && Number(item.quantity) > 0)
    .map((item) => ({
      name: item.name.trim(),
      quantity: Number(item.quantity),
      unit: item.unit || 'piece',
      unitPrice: roundCurrency(Number(item.unitPrice) || 0),
      total: calculateLineTotal(item.quantity, item.unitPrice),
    }));

  if (normalizedItems.length === 0) {
    throw new Error('Add at least one valid item to generate a bill.');
  }

  const totals = calculateBillTotals({
    items: normalizedItems,
    discount: billInput.discount,
    paymentMethod: billInput.paymentMethod,
    amountPaid: billInput.amountPaid,
  });

  const billNumber = generateBillNumber();

  return runTransaction(db, async (tx) => {
    // Idempotency guard against duplicate submissions
    const existingBill = await tx.get(billRef);
    if (existingBill.exists()) {
      return { id: existingBill.id, ...existingBill.data(), duplicate: true };
    }

    let customerId = billInput.customerId;
    let customerName = String(billInput.customerName || '').trim();
    let customerPhone = String(billInput.customerPhone || '').trim();
    let customerRef = null;
    let customerSnap = null;

    if (customerId && customerId !== 'new') {
      customerRef = doc(db, 'shops', shopId, 'customers', customerId);
      customerSnap = await tx.get(customerRef);
      if (!customerSnap.exists()) {
        throw new Error('Selected customer was not found.');
      }
      const cData = customerSnap.data();
      customerName = cData.name;
      customerPhone = cData.phone || '';
    } else {
      if (!customerName) {
        throw new Error('Customer name is required.');
      }
      customerRef = doc(collection(db, 'shops', shopId, 'customers'));
      customerId = customerRef.id;
    }

    const billDoc = {
      billNumber,
      customerId,
      customerName,
      customerPhone,
      items: normalizedItems,
      subtotal: totals.subtotal,
      discount: totals.discountAmount,
      grandTotal: totals.grandTotal,
      amountPaid: totals.paidAmount,
      udharAmount: totals.udharAmount,
      paymentMethod: billInput.paymentMethod || 'Cash',
      status: totals.status,
      source: billInput.source || 'manual',
      createdAt: serverTimestamp(),
    };

    if (customerSnap?.exists()) {
      const prev = customerSnap.data();
      tx.update(customerRef, {
        totalPurchases: roundCurrency((Number(prev.totalPurchases) || 0) + totals.grandTotal),
        totalPayments: roundCurrency((Number(prev.totalPayments) || 0) + totals.paidAmount),
        outstandingBalance: roundCurrency(
          (Number(prev.outstandingBalance) || 0) + totals.udharAmount
        ),
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.set(customerRef, {
        name: customerName,
        phone: customerPhone,
        address: '',
        openingBalance: 0,
        totalPurchases: totals.grandTotal,
        totalPayments: totals.paidAmount,
        outstandingBalance: totals.udharAmount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    tx.set(billRef, billDoc);

    if (totals.paidAmount > 0) {
      const paymentRef = doc(db, 'shops', shopId, 'payments', `pay_${billId}`);
      tx.set(paymentRef, {
        customerId,
        customerName,
        billId,
        billNumber,
        amount: totals.paidAmount,
        method: billInput.paymentMethod === 'UPI' ? 'UPI' : 'Cash',
        note: `Payment for ${billNumber}`,
        createdAt: serverTimestamp(),
      });
    }

    return {
      id: billId,
      ...billDoc,
      createdAt: new Date().toISOString(),
    };
  });
}

export async function recordCustomerPayment(
  shopId,
  { customerId, amount, method = 'Cash', note = '', submissionId }
) {
  requireDb(shopId);
  const payAmount = roundCurrency(Number(amount) || 0);
  if (payAmount <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }

  const paymentId = submissionId || doc(collection(db, 'shops', shopId, 'payments')).id;
  const paymentRef = doc(db, 'shops', shopId, 'payments', paymentId);
  const customerRef = doc(db, 'shops', shopId, 'customers', customerId);

  return runTransaction(db, async (tx) => {
    const existingPayment = await tx.get(paymentRef);
    if (existingPayment.exists()) {
      return { id: existingPayment.id, ...existingPayment.data(), duplicate: true };
    }

    const customerSnap = await tx.get(customerRef);
    if (!customerSnap.exists()) {
      throw new Error('Customer not found.');
    }

    const prev = customerSnap.data();
    const currentOutstanding = Number(prev.outstandingBalance) || 0;
    const nextOutstanding = roundCurrency(currentOutstanding - payAmount);

    const paymentDoc = {
      customerId,
      customerName: prev.name,
      billId: null,
      billNumber: null,
      amount: payAmount,
      method: method === 'UPI' ? 'UPI' : 'Cash',
      note: String(note || '').trim() || 'Udhar payment received',
      createdAt: serverTimestamp(),
    };

    tx.set(paymentRef, paymentDoc);
    tx.update(customerRef, {
      totalPayments: roundCurrency((Number(prev.totalPayments) || 0) + payAmount),
      outstandingBalance: nextOutstanding,
      updatedAt: serverTimestamp(),
    });

    return { id: paymentId, ...paymentDoc };
  });
}
