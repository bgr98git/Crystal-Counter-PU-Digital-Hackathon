import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLineTotal,
  calculateBillTotals,
  computeCustomerLedger,
} from '../src/utils/billingMath.js';

test('calculateLineTotal computes exact item subtotal', () => {
  assert.equal(calculateLineTotal(2, 45.5), 91);
  assert.equal(calculateLineTotal(0.5, 120), 60);
  assert.equal(calculateLineTotal(-2, 100), 0);
});

test('calculateBillTotals handles Cash, Udhar, discount, and partial payments', () => {
  const items = [
    { quantity: 2, unitPrice: 50 },
    { quantity: 1, unitPrice: 80 },
  ];

  const cashBill = calculateBillTotals({ items, discount: 10, paymentMethod: 'Cash' });
  assert.equal(cashBill.subtotal, 180);
  assert.equal(cashBill.discountAmount, 10);
  assert.equal(cashBill.grandTotal, 170);
  assert.equal(cashBill.paidAmount, 170);
  assert.equal(cashBill.udharAmount, 0);
  assert.equal(cashBill.status, 'Paid');

  const udharBill = calculateBillTotals({ items, discount: 0, paymentMethod: 'Udhar' });
  assert.equal(udharBill.paidAmount, 0);
  assert.equal(udharBill.udharAmount, 180);
  assert.equal(udharBill.status, 'Udhar');

  const partialBill = calculateBillTotals({
    items,
    discount: 0,
    paymentMethod: 'UPI',
    amountPaid: 100,
  });
  assert.equal(partialBill.paidAmount, 100);
  assert.equal(partialBill.udharAmount, 80);
  assert.equal(partialBill.status, 'Partial');
});

test('computeCustomerLedger computes running balance accurately', () => {
  const ledger = computeCustomerLedger({
    openingBalance: 500,
    bills: [
      { id: 'b1', billNumber: 'CC-1', grandTotal: 300, items: [{}], createdAt: 1000 },
    ],
    payments: [
      { id: 'p1', amount: 200, method: 'Cash', createdAt: 2000 },
    ],
  });

  assert.equal(ledger.openingBalance, 500);
  assert.equal(ledger.totalPurchases, 300);
  assert.equal(ledger.totalPayments, 200);
  assert.equal(ledger.closingBalance, 600);
  assert.equal(ledger.entries.length, 3);
  assert.equal(ledger.entries[2].balance, 600);
});
