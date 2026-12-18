import { formatINR } from './formatters';

export function buildWhatsAppBillMessage(bill, shop) {
  const lines = [
    `*${shop?.name || 'Crystal Counter'}*`,
    `Bill No: ${bill.billNumber || bill.id}`,
    `Customer: ${bill.customerName}`,
    '',
    '*Items:*',
    ...(bill.items || []).map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.quantity} ${item.unit}) - ${formatINR(item.total)}`
    ),
    '',
    `Subtotal: ${formatINR(bill.subtotal)}`,
    bill.discount > 0 ? `Discount: -${formatINR(bill.discount)}` : null,
    `*Grand Total: ${formatINR(bill.grandTotal)}*`,
    `Paid (${bill.paymentMethod}): ${formatINR(bill.amountPaid)}`,
    bill.udharAmount > 0 ? `*Remaining Udhar: ${formatINR(bill.udharAmount)}*` : 'Status: Paid',
    '',
    'Thank you for shopping with us! 🙏',
  ].filter(Boolean);

  return lines.join('\n');
}

export function getWhatsAppShareUrl(bill, shop) {
  const message = encodeURIComponent(buildWhatsAppBillMessage(bill, shop));
  const rawPhone = String(bill.customerPhone || '').replace(/\D/g, '');
  if (rawPhone.length === 10) {
    return `https://wa.me/91${rawPhone}?text=${message}`;
  }
  if (rawPhone.length > 10) {
    return `https://wa.me/${rawPhone}?text=${message}`;
  }
  return `https://wa.me/?text=${message}`;
}
