// Shared helpers for the Billing Report (Reports screen + print page).
import { isWeightBasedProduct } from "./billPricing";

// DD/MM/YYYY in the user's local time (bill_date is stored in UTC).
export function formatDateDMY(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${date.getFullYear()}`;
}

// YYYY-MM-DD in the user's local time, for <input type="date">.
export function toInputDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  const [dd, mm, yyyy] = formatDateDMY(date).split("/");
  return `${yyyy}-${mm}-${dd}`;
}

// New bills save From / To separately. Older bills only saved the billed
// customer, without saying whether it was the From or the To side.
// `matchedAsTo` is set by the Reports screen when such a bill was found
// through the "To" filter, so the customer is shown in the To column.
const hasFromOrTo = (bill) => Boolean(bill?.from_customer_id || bill?.to_customer_id);

export function getBillFrom(bill) {
  if (hasFromOrTo(bill)) return bill.fromCustomer?.customer_name || "-";
  if (bill?.matchedAsTo) return "-";
  return bill?.customer?.customer_name || "-";
}

export function getBillTo(bill) {
  if (hasFromOrTo(bill)) return bill.toCustomer?.customer_name || "-";
  if (bill?.matchedAsTo) return bill?.customer?.customer_name || "-";
  return bill?.customer?.company_name || "-";
}

// 25 -> "25", 1.5 -> "1.5", 1.25 -> "1.25"
function trimNumber(value) {
  return String(Number(Number(value || 0).toFixed(2)));
}

// Tariff as printed: "1.25/kg" when the line is charged by weight,
// otherwise the price per article, e.g. "50/nos".
export function getTariff(detail) {
  const uom = String(detail.uom || detail.item?.uom || "").trim().toLowerCase();
  const code = detail.item_code || detail.item?.item_code || "";
  const qty = Number(detail.quantity || 0);
  const weight = Number(detail.weight_kg || 0);
  const net = Number(detail.net_amount || 0);
  const isPerKg = isWeightBasedProduct(code, qty) || uom === "kg";

  if (isPerKg && qty > 0 && weight > 0) {
    return `${(net / (qty * weight)).toFixed(2)}/kg`;
  }

  const rate = trimNumber(detail.unit_price);
  return uom ? `${rate}/${uom}` : rate;
}

// One print row per bill item, oldest first.
// The date is printed on every row: a merged (rowSpan) date cell cannot be
// split between pages, so the browser left page 1 almost empty.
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
