
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import vete from "../../assets/Vete.png";
import "./BulkPayment.css";

const COMPANY = {
  name: "VETRIVELVAN TRANSPORT",
  proprietor: "PUSHPARAJ. M",
  address: "No.19/11, Ettiyamman Kovil Street, Near Karur Vaishya Bank, L.M.Kuppam, Ambur-635802, Tirupathur District",
  phone: "9894388505",
  pan: "ATCPP8634J",
  gstin: "33ATCPP8634J2ZE",
  stateCode: "33",
  bankName: "CANARA BANK",
  accountNumber: "120023794939",
  ifscCode: "CNRB0000959",
  branch: "AMBUR",
};

const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });

const dateText = (value) => {
  if (!value) return "-";
  return String(value).slice(0, 10);
};

const firstValue = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

const customerKey = (entry) =>
  String(
    firstValue(
      entry.bill.customer_id,
      entry.bill.customerId,
      entry.selectedBill.customer_id,
      entry.selectedBill.customerId,
      entry.bill.customer_name,
      entry.bill.customerName,
      entry.selectedBill.customerName,
      entry.selectedBill.customer_name,
      "unknown"
    )
  ).trim().toLowerCase();

function BulkPayment() {
  const navigate = useNavigate();
  const location = useLocation();
  const bills = location.state?.bills || [];

  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [amounts, setAmounts] = useState(() =>
    Object.fromEntries(
      bills.map((bill) => [bill.id, Number(bill.pending || 0)])
    )
  );
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState("");

  const total = bills.reduce(
    (sum, bill) => sum + Number(amounts[bill.id] || 0),
    0
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const payments = bills
      .filter((bill) => Number(amounts[bill.id]) > 0)
      .map((bill) => ({
        bill_id: bill.id,
        amount_paid: Number(amounts[bill.id]),
      }));

    if (!payments.length) {
      setError("Enter a payment amount for at least one bill.");
      return;
    }

    for (const bill of bills) {
      const amount = Number(amounts[bill.id] || 0);

      if (
        !Number.isFinite(amount) ||
        amount < 0 ||
        amount > Number(bill.pending || 0)
      ) {
        setError(
          `Invalid payment amount for bill ${
            bill.billNumber || bill.bill_number || bill.id
          }.`
        );
        return;
      }
    }

    const trimmedNote = String(note || "").trim();
    if (!trimmedNote) {
      setError("Please enter a note.");
      return;
    }

    setLoading(true);

    try {
      const response = await api("/api/payments/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payments,
          payment_method: paymentMethod,
          transaction_reference: reference,
          payment_date: paymentDate,
          note: trimmedNote,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || "Payment failed.");
      }

      const detailedBills = await Promise.all(
        payments.map(async (payment) => {
          const selectedBill = bills.find(
            (bill) => String(bill.id) === String(payment.bill_id)
          );

          try {
            const billResponse = await api(
              `/api/bills/${payment.bill_id}`
            );
            const billData = await billResponse.json();

            if (!billResponse.ok) {
              throw new Error("Unable to load bill details.");
            }

            const bill =
              billData.bill ||
              billData.data?.bill ||
              billData.data ||
              {};

            return {
              id: payment.bill_id,
              selectedBill: selectedBill || {},
              bill,
              items: billData.items || billData.data?.items || [],
              history:
                billData.payments || billData.data?.payments || [],
              amountPaidNow: payment.amount_paid,
              detailError: false,
            };
          } catch {
            return {
              id: payment.bill_id,
              selectedBill: selectedBill || {},
              bill: {},
              items: [],
              history: [],
              amountPaidNow: payment.amount_paid,
              detailError: true,
            };
          }
        })
      );

      setReceipt({
        receiptNumber: `BULK-${Date.now()}`,
        date: paymentDate,
        method: paymentMethod,
        reference,
        note: trimmedNote,
        total: Number(data.total_paid ?? total),
        bills: detailedBills,
      });
    } catch (err) {
      setError(err.message || "Unable to record payment.");
    } finally {
      setLoading(false);
    }
  };

  // Group bills by customer so each customer gets one receipt/table.
  const customerGroups = (receipt?.bills || []).reduce((groups, entry) => {
    const key = customerKey(entry);

    if (!groups[key]) {
      groups[key] = {
        key,
        customer:
          firstValue(
            entry.bill.customer_name,
            entry.bill.customerName,
            entry.selectedBill.customerName,
            entry.selectedBill.customer_name,
            "-"
          ),
        bills: [],
      };
    }

    groups[key].bills.push(entry);
    return groups;
  }, {});

  if (!bills.length && !receipt) {
    return (
      <div className="bulk-payment-container">
        <h2>No bills selected</h2>
        <p>Return to Billing and select the bills you want to pay.</p>
        <button type="button" onClick={() => navigate("/billing")}>
          Back to Billing
        </button>
      </div>
    );
  }

  return (
    <div className="bulk-payment-container">
      {!receipt ? (
        <>
          <div className="bulk-toolbar">
            <button
              type="button"
              className="back-button"
              onClick={() => navigate("/billing")}
            >
              ← Back
            </button>
          </div>

          <h2>Bill Payment</h2>

          <form className="bulk-payment-form" onSubmit={handleSubmit}>
            <div className="bulk-table-scroll">
              <table className="bulk-input-table">
                <thead>
                  <tr>
                    <th>Bill Number</th>
                    <th>Customer</th>
                    <th>Pending</th>
                    <th>Pay Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((bill) => (
                    <tr key={bill.id}>
                      <td>
                        {bill.billNumber ?? bill.bill_number ?? bill.id}
                      </td>
                      <td>
                        {bill.customerName ?? bill.customer_name ?? "-"}
                      </td>
                      <td>{money(bill.pending)}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={Number(bill.pending || 0)}
                          step="0.01"
                          value={amounts[bill.id] ?? ""}
                          onChange={(event) =>
                            setAmounts((previous) => ({
                              ...previous,
                              [bill.id]: event.target.value,
                            }))
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>Total Payment: {money(total)}</h3>

            <div className="bulk-form-fields">
              <label>
                Payment Method
                <select
                  value={paymentMethod}
                  onChange={(event) =>
                    setPaymentMethod(event.target.value)
                  }
                >
                  <option>Cash</option>
                  <option>UPI</option>
                  <option>Card</option>
                  <option>Bank Transfer</option>
                </select>
              </label>

              <label>
                Payment Date
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(event) =>
                    setPaymentDate(event.target.value)
                  }
                />
              </label>

              <label>
                Reference Number
                <input
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  placeholder="Optional"
                />
              </label>

              <label className="bulk-note-field">
                <span>
                  Note : <span className="bulk-required">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Enter payment note"
                />
              </label>
            </div>

            {error && <p className="bulk-error">{error}</p>}

            <button
              type="button"
              className="cancel-button"
              onClick={() => navigate("/billing")}
            >
              Cancel
            </button>{" "}
            <button type="submit" disabled={loading || total <= 0}>
              {loading ? "Processing..." : "Payment"}
            </button>
          </form>
        </>
      ) : (
        <>
          <div className="bulk-toolbar no-print">
            <button
              type="button"
              className="back-button"
              onClick={() => navigate("/billing")}
            >
              ← Back
            </button>
            <button
              type="button"
              className="print-button"
              onClick={() => window.print()}
            >
              Print Receipt
            </button>
          </div>

          <div id="bulk-printable-receipt">
            <header className="bulk-company-header">
              <div className="bulk-company-logo">
                {/* Add your logo image here later. */}
                 <img src={vete} alt="Default Logo" style={{ height: "70px", maxWidth: "120px", objectFit: "contain" }} />
              </div>

              <div className="bulk-company-main">
                <h1>{COMPANY.name}</h1>
                <strong>Proprietor : {COMPANY.proprietor}</strong>
                <p>
                  No.19/11, Ettiyamman Kovil Street,
                  <br />
                  Near Karur Vaishya Bank,
                  <br />
                  L.M.Kuppam,
                  <br />
                  Ambur-635802,
                  <br />
                  Tirupathur District
                </p>
                <strong>Cell : {COMPANY.phone}</strong>
              </div>

              <div className="bulk-company-tax">
                <p><b>PAN:</b> {COMPANY.pan}</p>
                <p><b>GSTIN:</b> {COMPANY.gstin}</p>
                <p><b>STATE CODE:</b> {COMPANY.stateCode}</p>
              </div>
            </header>

            <div className="bulk-receipt-title">
              Bulk Payment Receipt (WITH GST)
            </div>

            <div className="bulk-receipt-meta">
              <div>
                <span>RECEIPT NUMBER</span>
                <strong>{receipt.receiptNumber}</strong>
              </div>
              <div>
                <span>PAYMENT DATE</span>
                <strong>{dateText(receipt.date)}</strong>
              </div>
              <div>
                <span>PAYMENT METHOD</span>
                <strong>{receipt.method}</strong>
              </div>
              {receipt.reference && (
                <div>
                  <span>REFERENCE NUMBER</span>
                  <strong>{receipt.reference}</strong>
                </div>
              )}
              {receipt.note && (
                <div>
                  <span>NOTE</span>
                  <strong>{receipt.note}</strong>
                </div>
              )}
            </div>

            {Object.values(customerGroups).map((group) => {
              const rows = group.bills.flatMap((entry) => {
                const bill = entry.bill || {};
                const selected = entry.selectedBill || {};
                const billNumber = firstValue(
                  bill.bill_number,
                  bill.billNumber,
                  bill.bill_id,
                  selected.billNumber,
                  selected.bill_number,
                  entry.id
                );

                return (entry.items || []).map((item, index) => {
                  const net = Number(
                    firstValue(item.net_amount, item.sub_total, 0)
                  );
                  const cgst = Number(item.cgst_amount || 0);
                  const sgst = Number(item.sgst_amount || 0);
                  const gst = cgst + sgst;
                  const itemTotal = Number(
                    firstValue(item.total_amount, net + gst)
                  );

                  return {
                    key: `${entry.id}-${item.bill_detail_id || item.id || index}`,
                    billNumber,
                    product: firstValue(
                      item.productName,
                      item.item_name,
                      item.name,
                      "-"
                    ),
                    quantity: firstValue(item.quantity, item.qty, 0),
                    uom: firstValue(item.uom, item.unit, "-"),
                    price: firstValue(item.unit_price, item.price, 0),
                    gstRate: Number(
                      firstValue(
                        item.gst_rate,
                        item.gst_percent,
                        item.tax_rate,
                        net ? (gst / net) * 100 : 0
                      )
                    ),
                    net,
                    gst,
                    itemTotal,
                  };
                });
              });

              const billTotals = group.bills.map((entry) => {
                const bill = entry.bill || {};
                const selected = entry.selectedBill || {};
                const grandTotal = Number(
                  firstValue(
                    bill.grand_total,
                    bill.total_amount,
                    selected.grand_total,
                    selected.total,
                    0
                  )
                );

                const oldPending = Number(
                  firstValue(bill.pending, selected.pending, 0)
                );
                const paidBefore = Number(
                  firstValue(
                    bill.amount_paid,
                    selected.amount_paid,
                    grandTotal - oldPending
                  )
                );

                return {
                  entry,
                  grandTotal,
                  paidBefore,
                  pendingAfter: Math.max(
                    0,
                    grandTotal - paidBefore - entry.amountPaidNow
                  ),
                  subtotal: Number(
                    firstValue(bill.sub_total, bill.subtotal, 0)
                  ),
                  cgst: Number(bill.cgst_total || 0),
                  sgst: Number(bill.sgst_total || 0),
                };
              });

              const grandTotal = billTotals.reduce(
                (sum, item) => sum + item.grandTotal,
                0
              );
              const subtotal = billTotals.reduce(
                (sum, item) => sum + item.subtotal,
                0
              );
              const cgst = billTotals.reduce(
                (sum, item) => sum + item.cgst,
                0
              );
              const sgst = billTotals.reduce(
                (sum, item) => sum + item.sgst,
                0
              );
              const paidNow = group.bills.reduce(
                (sum, entry) => sum + entry.amountPaidNow,
                0
              );
              const pendingAfter = billTotals.reduce(
                (sum, item) => sum + item.pendingAfter,
                0
              );

              return (
                <section className="bulk-customer-section" key={group.key}>
                  <div className="bulk-customer-meta">
                    <div>
                      <span>CUSTOMER</span>
                      <strong>{group.customer}</strong>
                    </div>
                    <div>
                      <span>NUMBER OF BILLS</span>
                      <strong>{group.bills.length}</strong>
                    </div>
                    <div>
                      <span>PAYMENT DATE</span>
                      <strong>{dateText(receipt.date)}</strong>
                    </div>
                  </div>

                  <div className="bulk-products">
                    <h4>Bill &amp; Product Details</h4>
                    <table>
                      <thead>
                        <tr>
                          <th>Bill No.</th>
                          <th>Product Name</th>
                          <th>Qty</th>
                          <th>UOM</th>
                          <th>Price</th>
                          <th>GST %</th>
                          <th>Net Amount</th>
                          <th>Total GST</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.length ? (
                          rows.map((row) => (
                            <tr key={row.key}>
                              <td>{row.billNumber}</td>
                              <td>{row.product}</td>
                              <td>{row.quantity}</td>
                              <td>{row.uom}</td>
                              <td>{money(row.price)}</td>
                              <td>{row.gstRate.toFixed(0)}%</td>
                              <td>{money(row.net)}</td>
                              <td>{money(row.gst)}</td>
                              <td>{money(row.itemTotal)}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan="9">
                              Product details were not returned by the bill API.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="bulk-bill-totals">
                    <h4>Bill-wise Summary</h4>
                    <table>
                      <thead>
                        <tr>
                          <th>Bill No.</th>
                          <th>Bill Total</th>
                          <th>Paid Now</th>
                          <th>Pending After Payment</th>
                        </tr>
                      </thead>
                      <tbody>
                        {billTotals.map((item) => {
                          const bill = item.entry.bill || {};
                          const selected = item.entry.selectedBill || {};

                          return (
                            <tr key={item.entry.id}>
                              <td>
                                {firstValue(
                                  bill.bill_number,
                                  bill.billNumber,
                                  bill.bill_id,
                                  selected.billNumber,
                                  selected.bill_number,
                                  item.entry.id
                                )}
                              </td>
                              <td>{money(item.grandTotal)}</td>
                              <td>{money(item.entry.amountPaidNow)}</td>
                              <td>{money(item.pendingAfter)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="bulk-summary">
                    <div className="bulk-tax-summary">
                      <p><span>Total Net Amount:</span><b>{money(subtotal)}</b></p>
                      <p><span>Total CGST:</span><b>{money(cgst)}</b></p>
                      <p><span>Total SGST:</span><b>{money(sgst)}</b></p>
                      <p><span>Total GST:</span><b>{money(cgst + sgst)}</b></p>

                      <div className="bulk-grand-total">
                        Grand Total: {money(grandTotal)}
                      </div>

                      <div className="bulk-paid-pending">
                        <div>
                          <span>Amount Paid Now</span>
                          <strong>{money(paidNow)}</strong>
                        </div>
                        <div>
                          <span>Pending Amount</span>
                          <strong>{money(pendingAfter)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="bulk-payment-history">
                      <h4>PAYMENT HISTORY</h4>
                      {group.bills.flatMap((entry) =>
                        (entry.history || []).map((payment, index) => (
                          <div
                            className="bulk-history-row"
                            key={`${entry.id}-${payment.id || index}`}
                          >
                            <b>
                              {money(
                                firstValue(
                                  payment.amount_paid,
                                  payment.amount,
                                  0
                                )
                              )}
                            </b>
                            <span>
                              {payment.payment_method || payment.method || "-"}
                            </span>
                            <span>
                              {dateText(
                                payment.payment_date || payment.created_at
                              )}
                            </span>
                          </div>
                        ))
                      )}
                      <div className="bulk-history-row bulk-current-payment">
                        <b>{money(paidNow)}</b>
                        <span>{receipt.method} (This payment)</span>
                        <span>{dateText(receipt.date)}</span>
                      </div>
                    </div>
                  </div>

                  {group.bills.some((entry) => entry.detailError) && (
                    <p className="bulk-detail-warning no-print">
                      Some bill details could not be loaded. Check the
                      GET /api/bills/:id response.
                    </p>
                  )}
                </section>
              );
            })}

            <div className="bulk-receipt-total">
              <span>TOTAL BULK PAYMENT</span>
              <strong>{money(receipt.total)}</strong>
            </div>

            <div className="bulk-bank-details">
              <h3>{COMPANY.name} BANK DETAILS</h3>
              <p><b>BANK NAME</b><strong>: {COMPANY.bankName}</strong></p>
              <p><b>ACCOUNT NO</b><strong>: {COMPANY.accountNumber}</strong></p>
              <p><b>IFSC CODE</b><strong>: {COMPANY.ifscCode}</strong></p>
              <p><b>BRANCH</b><strong>: {COMPANY.branch}</strong></p>
            </div>

            <div className="bulk-footer-tax">
              <span>PAN: {COMPANY.pan}</span>
              <span>GSTIN: {COMPANY.gstin}</span>
              <span>State Code: {COMPANY.stateCode}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default BulkPayment;
