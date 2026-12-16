// Shared helpers for the Billing Report (Reports screen + print page).

// DD/MM/YYYY in the user's local time (bill_date is stored in UTC).
export function formatDateDMY(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${date.getFullYear()}`;
}

// New bills save From / To separately. Older bills only have one customer.
export function getBillFrom(bill) {
  return bill?.fromCustomer?.customer_name || bill?.customer?.customer_name || "-";
}

export function getBillTo(bill) {
  return bill?.toCustomer?.customer_name || bill?.customer?.company_name || "-";
}

// 25 -> "25", 1.5 -> "1.5", 1.25 -> "1.25"
function trimNumber(value) {
  return String(Number(Number(value || 0).toFixed(2)));
}

// Tariff: per kg -> amount / (articles x weight), otherwise the unit price.
function getTariff(detail) {
  const uom = String(detail.uom || detail.item?.uom || "").trim();
  const qty = Number(detail.quantity || 0);
  const weight = Number(detail.weight_kg || 0);
  const net = Number(detail.net_amount || 0);
  const isPerKg = uom.toLowerCase() === "kg";

  const rate = isPerKg && qty > 0 && weight > 0 ? net / (qty * weight) : Number(detail.unit_price || 0);
  return uom ? `${trimNumber(rate)}/${uom.toLowerCase()}` : trimNumber(rate);
}

// One print row per bill item, oldest first, with the date cell merged
// across rows that share the same date (like the client's Excel format).
export function buildBillingPrintRows(bills = []) {
  const sorted = [...bills].sort((a, b) => {
    const diff = new Date(a.bill_date || a.created_at) - new Date(b.bill_date || b.created_at);
    return diff || Number(a.bill_id || 0) - Number(b.bill_id || 0);
  });

  const rows = [];
  sorted.forEach((bill) => {
    const details = bill.details?.length ? bill.details : [null];
    details.forEach((detail, index) => {
      const weight = Number(detail?.weight_kg || 0);
      rows.push({
        key: `${bill.bill_id}-${detail?.bill_detail_id ?? index}`,
        date: formatDateDMY(bill.bill_date || bill.created_at),
        from: getBillFrom(bill),
        to: getBillTo(bill),
        invoiceNo: bill.invoice_number || bill.bill_number || "-",
        product: detail?.item?.item_name || "-",
        articles: detail ? Number(detail.quantity || 0) : "-",
        weight: weight > 0 ? trimNumber(weight) : "-",
        tariff: detail ? getTariff(detail) : "-",
        freight: detail ? Number(detail.net_amount || 0) : Number(bill.sub_total || 0),
        total: detail ? Number(detail.total_amount || detail.net_amount || 0) : Number(bill.sub_total || 0),
      });
    });
  });

  // rowSpan for the Date column
  for (let i = 0; i < rows.length; ) {
    let j = i + 1;
    while (j < rows.length && rows[j].date === rows[i].date) j += 1;
    rows[i].dateRowSpan = j - i;
    for (let k = i + 1; k < j; k += 1) rows[k].dateRowSpan = 0;
    i = j;
  }

  return rows;
}

export function getBillingPrintTotals(bills = []) {
  const sum = (field) => bills.reduce((total, bill) => total + Number(bill[field] || 0), 0);
  const lineTotal = bills.reduce(
    (total, bill) =>
      total + (bill.details?.length
        ? bill.details.reduce((s, d) => s + Number(d.total_amount || d.net_amount || 0), 0)
        : Number(bill.sub_total || 0)),
    0
  );
  return {
    subTotal: lineTotal,
    localLoading: sum("local_loading_charges"),
    discount: sum("discount"),
    grandTotal: sum("grand_total"),
  };
}
