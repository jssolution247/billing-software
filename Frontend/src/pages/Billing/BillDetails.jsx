
import { useState, useEffect } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../../api/client";
import "./BillDetails.css";

function BillDetails() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();

  const isEditMode = searchParams.get("mode") === "edit";

  const [printFormat, setPrintFormat] = useState("a4");
  const [billType, setBillType] = useState("with_gst");
  const [isDeleted, setIsDeleted] = useState(false);

  const [items, setItems] = useState([]);
  const [payments, setPayments] = useState([]);

  const [bill, setBill] = useState({
    clientName: "",
    billNumber: "",
    billDate: "",
    paymentStatus: "",
  });

  const [totals, setTotals] = useState({
    totalAmount: 0,
    totalGst: 0,
    discount: 0,
    localLoadingCharges: 0,
    total: 0,
    amountPaid: 0,
    pendingAmount: 0,
  });

  // SAVE BILL
  const handleSave = async (e) => {
    e.preventDefault();

    if (isDeleted) {
      alert("Deleted bills cannot be edited.");
      return;
    }

    try {
      const payload = {
        bill_id: Number(id),
        items: items.map((item) => ({
          bill_detail_id: item.bill_detail_id,
          quantity: Number(item.qty),
        })),
      };

      const response = await api("/api/bills/updatebill", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Bill update failed");
      }
      navigate(-1);

    } catch (error) {
      console.error("Bill update error:", error);
      alert(error.message || "Failed to update bill");
    }
  };

  // CHANGE QUANTITY AND RECALCULATE TOTALS
  const handleQuantityChange = (itemId, newQuantity) => {
    if (!isEditMode || isDeleted) return;

    const quantity = Math.max(0, Number(newQuantity) || 0);

    const updatedItems = items.map((item) => {
      if (item.id !== itemId) return item;

      const netAmount = quantity * Number(item.price || 0);

      const gstRate =
        billType === "with_gst" ? Number(item.gst || 0) : 0;

      const gstAmount = (netAmount * gstRate) / 100;

      return {
        ...item,
        qty: quantity,
        totalPrice: netAmount,
        totalGst: gstAmount,
        total: netAmount + gstAmount,
      };
    });

    setItems(updatedItems);

    const subTotal = updatedItems.reduce(
      (sum, item) => sum + Number(item.totalPrice || 0),
      0
    );

    const gstTotal = updatedItems.reduce(
      (sum, item) => sum + Number(item.totalGst || 0),
      0
    );

    const grandTotal = subTotal + gstTotal;

    setTotals((prev) => ({
      ...prev,
      totalAmount: subTotal,
      totalGst: gstTotal,
      total: grandTotal,
      pendingAmount: grandTotal - prev.amountPaid,
    }));
  };

  // FETCH BILL DETAILS
  useEffect(() => {
    const fetchBillDetails = async () => {
      try {
        const response = await api(`/api/bills/${id}`);
        const data = await response.json();

        if (!response.ok || !data.success || !data.bill) {
          throw new Error(data.error || "Could not load bill details.");
        }

        // Check whether this bill is deleted
        const deleted = Number(data.bill.status) === 2;
        setIsDeleted(deleted);

        const type = data.bill.bill_type || "with_gst";
        setBillType(type);

        setBill({
    clientName:
        data.bill.clientName || data.bill.customer_name || "",
    billNumber:
        data.bill.bill_number || data.bill.bill_id || "",
    billDate: data.bill.bill_date
        ? String(data.bill.bill_date).split("T")[0]
        : data.bill.createdAt || data.bill.created_at
            ? String(
                data.bill.createdAt || data.bill.created_at
            ).split("T")[0]
            : "",
    paymentStatus: data.bill.payment_status || "Pending",
    deleted_by: data.bill.deleted_by || null,
    deleted_by_name: data.bill.deleted_by_name || "",
    deleted_by_role: data.bill.deleted_by_role || "",
    deleted_at: data.bill.deleted_at || null,
});
        setItems(
          (data.items || []).map((item) => {
            const cgst = Number(item.cgst_amount || 0);
            const sgst = Number(item.sgst_amount || 0);
            const net = Number(item.net_amount || 0);

            const totalGstAmt = cgst + sgst;
            const gstRate =
              net > 0 ? (totalGstAmt / net) * 100 : 0;

            return {
              id: item.bill_detail_id || item.item_id,
              bill_detail_id: item.bill_detail_id,
              item_id: item.item_id,
              productName:
                item.productName || item.item_name || "",
              qty: Number(item.quantity || 0),
              uom: item.uom || "Nos",
              weightKg: Number(item.weight_kg || 0),
              price: item.unit_price || 0,
              gst: gstRate.toFixed(0),
              totalPrice: net,
              totalGst: totalGstAmt,
              total: Number(item.total_amount || 0),
            };
          }));

          const totalPaid = (data.payments || []).reduce((sum, p) => sum + Number(p.amount_paid || 0), 0);
          const grandTotal = Number(data.bill.grand_total || 0);
          const subTotal = Number(data.bill.sub_total || 0);
          const cgstTotal = Number(data.bill.cgst_total || 0);
          const sgstTotal = Number(data.bill.sgst_total || 0);
          const discount = Number(data.bill.discount || 0);
          const localLoadingCharges = Number(data.bill.local_loading_charges || 0);

          setTotals({
            totalAmount: subTotal,
            totalGst: cgstTotal + sgstTotal,
            discount,
            localLoadingCharges,
            total: grandTotal,
            amountPaid: totalPaid,
            pendingAmount: grandTotal - totalPaid,
          });

          setPayments(data.payments || []);
      } catch (error) {
        console.error("Error fetching bill details:", error);
        alert(error.message || "Error fetching bill details");
      }
    };

    fetchBillDetails();
  }, [id]);

  const isTaxable = billType === "with_gst";

  return (
    <div className={`bill-details-page format-${printFormat}`}>
      <div id="printable-bill-details">
        <div className="bill-details-header">
          <h1>
            Bill Details & Tax Print View ({billType.replace("_", " ").toUpperCase()})
          </h1>
          {isDeleted && (
            <span className="deleted-status-badge">
              Deleted by {bill.deleted_by_role || "User"} ({bill.deleted_by_name || "Unknown"})
            </span>
          )}
        </div>

        <div className="bill-content-wrapper">
          <div className="bill-content-inner">
            <div className="bill-info">
              <div className="bill-field">
                <label>Client Name</label>
                <input type="text" name="clientName" value={bill.clientName} readOnly />
              </div>

              <div className="bill-field">
                <label>Bill Number</label>
                <input type="text" name="billNumber" value={bill.billNumber} readOnly />
              </div>

              <div className="bill-field">
                <label>Bill Date</label>
                <input type="date" name="billDate" value={bill.billDate} readOnly />
              </div>

              <div className="bill-field">
                <label>Payment Status</label>
                <input type="text" name="paymentStatus" value={bill.paymentStatus} readOnly />
              </div>
            </div>

            <div className="items-section">
              <div className="items-header">
                <h2>Product Details {isTaxable ? "& GST Breakdown" : ""}</h2>
              </div>

              <div className="items-table-wrapper">
                <table className="items-table">
                  <thead>
                    <tr>
                      <th>Product Name</th>
                      <th>Qty</th>
                      <th>UOM</th>
                      <th>Weight (Kg)</th>
                      <th>Price</th>
                      {isTaxable && <th>GST %</th>}
                      {isTaxable && <th>Net Amount</th>}
                      {isTaxable && <th>Total GST</th>}
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isTaxable ? "9" : "6"}
                          style={{ textAlign: "center", padding: "15px" }}
                        >
                          No items found for this bill
                        </td>
                      </tr>
                    ) : (
                      items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <input type="text" value={item.productName} readOnly />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="1"
                              value={item.qty}
                              readOnly={!isEditMode || isDeleted}
                              onChange={(e) =>
                                handleQuantityChange(item.id, e.target.value)
                              }
                            />
                          </td>
                          <td>
                            <input type="text" value={item.uom} readOnly />
                          </td>
                          <td>
                            <input type="number" value={item.weightKg} readOnly />
                          </td>
                          <td>
                            <input type="number" value={item.price} readOnly />
                          </td>
                          {isTaxable && (
                            <td>
                              <input type="number" value={item.gst} readOnly />
                            </td>
                          )}
                          {isTaxable && (
                            <td>
                              <input type="number" value={item.totalPrice} readOnly />
                            </td>
                          )}
                          {isTaxable && (
                            <td>
                              <input type="number" value={item.totalGst} readOnly />
                            </td>
                          )}
                          <td>
                            <input type="number" value={item.total} readOnly />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bill-bottom">
              <div className="amount-section">
                <div className="amount-field">
                  <label>{isTaxable ? "Total Net Amount" : "Sub Total"}</label>
                  <input type="number" value={totals.totalAmount} readOnly />
                </div>

                {isTaxable && (
                  <div className="amount-field">
                    <label>Total GST (CGST + SGST)</label>
                    <input type="number" value={totals.totalGst} readOnly />
                  </div>
                )}

                <div className="amount-field">
                  <label>Discount</label>
                  <input type="number" value={totals.discount} readOnly />
                </div>

                <div className="amount-field">
                  <label>Local / Loading Charges</label>
                  <input type="number" value={totals.localLoadingCharges} readOnly />
                </div>

                <div className="amount-field">
                  <label>Grand Total</label>
                  <input type="number" value={totals.total} readOnly />
                </div>
              </div>

              <div className="payment-section">
                <div className="amount-field">
                  <label>Amount Paid</label>
                  <input type="number" value={totals.amountPaid} readOnly />
                </div>

                <div className="amount-field">
                  <label>Pending Amount</label>
                  <input type="number" value={totals.pendingAmount} readOnly />
                </div>
              </div>

              <div className="payment-history">
                <div className="payment-history-header">
                  <h3>Payment History</h3>
                  <span className="payment-count">
                    {payments.length} {payments.length === 1 ? "entry" : "entries"}
                  </span>
                </div>

                {payments.length === 0 ? (
                  <p className="payment-empty">No payments recorded yet.</p>
                ) : (
                  <div className="payment-history-list">
                    {payments.map((p, idx) => (
                      <div className="history-card" key={p.payment_id || idx}>
                        <div className="history-card-top">
                          <span className="history-amount">
                            ₹ {Number(p.amount_paid || 0).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                          <span className="history-mode">
                            {p.payment_method || "Cash"}
                          </span>
                          <span className="history-date">
                            {p.payment_date ? p.payment_date.split("T")[0] : "-"}
                          </span>
                        </div>
                        {(p.note || p.transaction_reference) && (
                          <div className="history-card-meta">
                            {p.note && (
                              <span className="history-note">
                                <strong>Note:</strong> {p.note}
                              </span>
                            )}
                            {p.transaction_reference && (
                              <span className="history-ref">
                                <strong>Ref:</strong> {p.transaction_reference}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ACTION BAR */}
      <div
        className="receipt-actions-bar no-print"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: "20px",
          maxWidth: "210mm",
          margin: "20px auto 0 auto",
        }}
      >
        <button
          onClick={() => navigate(-1)}
          style={{
            padding: "10px 20px",
            background: "#4b5563",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer",
            fontWeight: "bold",
            fontSize: "14px",
          }}
        >
          ← Back
        </button>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          {isEditMode && !isDeleted && (
            <button
              type="button"
              onClick={handleSave}
              style={{
                padding: "10px 20px",
                background: "#10b981",
                color: "#fff",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: "14px",
              }}
            >
              Save Changes
            </button>
          )}

          <span style={{ fontSize: "14px", fontWeight: "600", color: "#334155" }}>
            Print Format:
          </span>
          <select
            value={printFormat}
            onChange={(e) => setPrintFormat(e.target.value)}
            style={{
              padding: "8px 12px",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              fontSize: "14px",
              outline: "none",
            }}
          >
            <option value="a4">A4 Detailed Invoice</option>
            <option value="thermal">Thermal Receipt</option>
          </select>

          <button
            onClick={() => navigate(`/receipt/${id || 1}`)}
            style={{
              padding: "10px 22px",
              background: "#007bff",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "14px",
              boxShadow: "0 4px 12px rgba(0, 123, 255, 0.3)",
            }}
          >
            Print Invoice
          </button>
        </div>
      </div>
    </div>
  );
}

export default BillDetails;
