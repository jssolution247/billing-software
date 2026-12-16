// Builds the table rows for the "Payment Bill Details" report.
// Bills paid together in one bulk payment share the same note, so the note
// is shown once, as its own row, right after the last bill of that payment.
export function buildPaymentDetailRows(bills = []) {
  const groupKey = (payment) =>
    `${payment.note}__${String(payment.payment_date || "").slice(0, 10)}`;

  // Find the last bill index for every note group
  const lastIndexByGroup = new Map();
  const groupNote = new Map();

  bills.forEach((bill, index) => {
    (bill.payments || []).forEach((payment) => {
      if (!payment.note) return;
      const key = groupKey(payment);
      lastIndexByGroup.set(key, index);
      groupNote.set(key, payment.note);
    });
  });

  const rows = [];

  bills.forEach((bill, index) => {
    rows.push({ type: "bill", key: `bill-${bill.bill_id}`, bill });

    lastIndexByGroup.forEach((lastIndex, key) => {
      if (lastIndex === index) {
        rows.push({ type: "note", key: `note-${key}`, note: groupNote.get(key) });
      }
    });
  });

  return rows;
}