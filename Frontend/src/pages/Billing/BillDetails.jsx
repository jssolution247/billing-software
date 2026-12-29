
import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import Select from "react-select";
import { api } from "../../api/client";
import { useFeedback } from "../../components/Feedback";
import { toInputDate } from "../../utils/billingReport";
import "./BillDetails.css";

const UOM_OPTIONS = ["Nos", "Pc", "PC", "Kg", "Box", "Litre", "art"];

// Dropdown menus open above the table instead of being cut off by it.
const selectProps = {
  menuPortalTarget: document.body,
  styles: {
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
    control: (base) => ({ ...base, minHeight: 34, fontSize: 13 }),
    option: (base) => ({ ...base, fontSize: 13 }),
  },
};

const round2 = (value) => Number(Number(value || 0).toFixed(2));

// Bill line from the API -> table row
const toRow = (item) => {
  const net = Number(item.net_amount || 0);
  const gstAmount = Number(item.cgst_amount || 0) + Number(item.sgst_amount || 0);
  const qty = Number(item.quantity || 0);
  const weight = Number(item.weight_kg || 0);
  const perKg = Boolean(item.per_kg);

  return {
    id: item.bill_detail_id,
    bill_detail_id: item.bill_detail_id,
    item_id: item.item_id,
    productName: item.productName || "",
    qty,
    uom: item.uom || "Nos",
    weightKg: weight,
    perKg,
    // Rate per kg for weight-based lines, otherwise price per article
    price: perKg ? round2(net / (qty * weight)) : Number(item.unit_price || 0),
    priceEdited: false,
    gst: net > 0 ? round2((gstAmount / net) * 100) : 0,
    gstEdited: false,
    totalPrice: net,
    totalGst: gstAmount,
    total: Number(item.total_amount || 0),
    error: "",
  };
};

// Table row -> payload line. Untouched values are left for the server to keep.
const toLine = (row) => ({
  bill_detail_id: row.bill_detail_id,
  item_id: row.item_id,
  quantity: Number(row.qty),
  weight_kg: Number(row.weightKg || 0),
  uom: row.uom,
  price: row.price,
  price_edited: row.priceEdited,
  price_per_kg: row.perKg,
  ...(row.gstEdited ? { gst_rate: row.gst } : {}),
});

function BillDetails() {
  const navigate = useNavigate();
  const { toast } = useFeedback();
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
    invoiceNumber: "",
    customerId: null,
    fromCustomerId: null,
    toCustomerId: null,
    fromName: "",
    toName: "",
  });
  const [originalBillDate, setOriginalBillDate] = useState("");

  // Which side pays the bill: "from", "to" or "" (older bills)
  const [billedSide, setBilledSide] = useState("");
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [removedIds, setRemovedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const newRowId = useRef(0);
  const priceTimers = useRef({});
  const priceRequests = useRef({});

  const [discount, setDiscount] = useState(0);
  const [localLoadingCharges, setLocalLoadingCharges] = useState(0);
  const [amountPaid, setAmountPaid] = useState(0);
  const [savedTotals, setSavedTotals] = useState(null);

  const canEdit = isEditMode && !isDeleted;

  // Viewing shows the saved totals; editing shows them live.
  const totalAmount = canEdit
    ? round2(items.reduce((sum, item) => sum + Number(item.totalPrice || 0), 0))
    : savedTotals?.totalAmount || 0;
  const totalGst = canEdit
    ? round2(items.reduce((sum, item) => sum + Number(item.totalGst || 0), 0))
    : savedTotals?.totalGst || 0;
  const grandTotal = canEdit
    ? round2(totalAmount + totalGst + Number(localLoadingCharges || 0) - Number(discount || 0))
    : savedTotals?.total || 0;
  const pendingAmount = round2(grandTotal - amountPaid);

  // SAVE BILL
  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (isDeleted) {
      toast.warning("Deleted bills cannot be edited.");
      return;
    }

    if (!bill.billDate) {
      toast.warning("Please select a Bill Date.");
      return;
    }
    if (!String(bill.invoiceNumber).trim()) {
      toast.warning("Please enter an Invoice Number.");
      return;
    }

    const hasFromOrTo = bill.fromCustomerId || bill.toCustomerId;
    const billedCustomerId =
      billedSide === "from" ? bill.fromCustomerId
        : billedSide === "to" ? bill.toCustomerId
          : null;
    if (hasFromOrTo && !billedCustomerId) {
      toast.warning("Please choose which customer this bill is charged to (From or To).");
      return;
    }

    if (items.length === 0) {
      toast.warning("A bill must have at least one product.");
      return;
    }
    if (items.some((item) => !item.item_id)) {
      toast.warning("Please select a product for every line, or remove the empty line.");
      return;
    }
    const badLine = items.find((item) => item.error);
    if (badLine) {
      toast.warning(badLine.error);
      return;
    }
    if (grandTotal < 0) {
      toast.warning("Discount cannot exceed the total bill amount.");
      return;
    }

    setSaving(true);
    try {
      const response = await api("/api/bills/updatebill", {
        method: "PUT",
        body: JSON.stringify({
          bill_id: Number(id),
          ...(bill.billDate !== originalBillDate ? { bill_date: bill.billDate } : {}),
          invoice_number: String(bill.invoiceNumber).trim(),
          from_customer_id: bill.fromCustomerId,
          to_customer_id: bill.toCustomerId,
          ...(billedCustomerId ? { customer_id: billedCustomerId } : {}),
          discount: Number(discount || 0),
          local_loading_charges: Number(localLoadingCharges || 0),
          items: items.map(toLine),
          removed_detail_ids: removedIds,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Bill update failed");
      }

      toast.success("Bill updated successfully!");
      navigate(-1);
    } catch (error) {
      console.error("Bill update error:", error);
      toast.error(error.message || "Failed to update bill");
      setSaving(false);
    }
  };

  // CHANGE FROM / TO CUSTOMER
  const handleCustomerChange = (side, option) => {
    const customerId = option ? option.value : null;
    setBill((prev) => ({
      ...prev,
      [side === "from" ? "fromCustomerId" : "toCustomerId"]: customerId,
    }));
    // Older bills: the side holding the billed customer is the one that pays
    if (!billedSide && customerId === bill.customerId) setBilledSide(side);
  };

  // CHANGE A PRODUCT LINE. The server prices it with the same rules it saves with.
  const patchRow = (rowId, patch) =>
    setItems((prev) => prev.map((row) => (row.id === rowId ? { ...row, ...patch } : row)));

  const requestPrice = (row) => {
    clearTimeout(priceTimers.current[row.id]);
    const requestNo = (priceRequests.current[row.id] || 0) + 1;
    priceRequests.current[row.id] = requestNo;
    if (!row.item_id) return;

    priceTimers.current[row.id] = setTimeout(async () => {
      let patch;
      try {
        const response = await api("/api/bills/preview-line", {
          method: "POST",
          body: JSON.stringify({ bill_id: Number(id), line: toLine(row) }),
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.error || "Could not calculate the price");
        }
        const { line } = data;
        const keepTyped = row.priceEdited && line.per_kg === row.perKg;
        patch = {
          perKg: line.per_kg,
          priceEdited: keepTyped,
          ...(keepTyped ? {} : { price: line.price }),
          totalPrice: line.net_amount,
          totalGst: round2(line.cgst_amount + line.sgst_amount),
          total: line.total_amount,
          error: "",
        };
      } catch (error) {
        patch = { error: error.message, totalPrice: 0, totalGst: 0, total: 0 };
      }
      // Ignore the answer if the row was changed again meanwhile
      if (priceRequests.current[row.id] === requestNo) patchRow(row.id, patch);
    }, 250);
  };

  const handleItemChange = (row, patch) => {
    if (!canEdit) return;
    const updated = { ...row, ...patch };
    patchRow(row.id, patch);
    if (!("uom" in patch) || "item_id" in patch) requestPrice(updated);
  };

  const handleProductChange = (row, option) => {
    const product = products.find((p) => p.item_id === option.value);
    const qty = Number(row.qty) || 1;
    const tier = (product.tiers || []).find(
      (t) => qty >= Number(t.min_qty) && qty <= Number(t.max_qty)
    );
    handleItemChange(row, {
      item_id: product.item_id,
      productName: product.item_name,
      uom: product.uom || "Nos",
      price: Number(tier?.total_price ?? product.mrp ?? 0),
      priceEdited: false,
    });
  };

  const addRow = () => {
    newRowId.current += 1;
    setItems((prev) => [
      ...prev,
      { ...toRow({ quantity: 1 }), id: `new-${newRowId.current}`, bill_detail_id: undefined },
    ]);
  };

  const removeRow = (row) => {
    clearTimeout(priceTimers.current[row.id]);
    priceRequests.current[row.id] = (priceRequests.current[row.id] || 0) + 1;
    setItems((prev) => prev.filter((item) => item.id !== row.id));
    if (row.bill_detail_id) setRemovedIds((prev) => [...prev, row.bill_detail_id]);
  };

  // CUSTOMERS AND PRODUCTS FOR THE EDIT DROPDOWNS
  useEffect(() => {
    if (!isEditMode) return;
    api("/api/customers")
      .then((res) => res.json())
      .then((data) => setCustomers(data.customers || []))
      .catch((err) => console.error("Error fetching customers:", err));
    api("/api/items")
      .then((res) => res.json())
      .then((data) => setProducts(data.items || []))
      .catch((err) => console.error("Error fetching items:", err));
  }, [isEditMode]);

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
    billDate: toInputDate(data.bill.bill_date),
    paymentStatus: data.bill.payment_status || "Pending",
    deleted_by: data.bill.deleted_by || null,
    deleted_by_name: data.bill.deleted_by_name || "",
    deleted_by_role: data.bill.deleted_by_role || "",
    deleted_at: data.bill.deleted_at || null,
    invoiceNumber: data.bill.invoice_number || "",
    customerId: data.bill.customer_id || null,
    fromCustomerId: data.bill.from_customer_id || null,
    toCustomerId: data.bill.to_customer_id || null,
    fromName: data.bill.fromName || "",
    toName: data.bill.toName || "",
});
        setOriginalBillDate(toInputDate(data.bill.bill_date));
        setBilledSide(
          !data.bill.customer_id ? ""
            : data.bill.customer_id === data.bill.from_customer_id ? "from"
              : data.bill.customer_id === data.bill.to_customer_id ? "to"
                : ""
        );
        setRemovedIds([]);
        setItems((data.items || []).map(toRow));

          const totalPaid = (data.payments || []).reduce((sum, p) => sum + Number(p.amount_paid || 0), 0);
          setSavedTotals({
            totalAmount: Number(data.bill.sub_total || 0),
            totalGst: Number(data.bill.cgst_total || 0) + Number(data.bill.sgst_total || 0),
            total: Number(data.bill.grand_total || 0),
          });
          setDiscount(Number(data.bill.discount || 0));
          setLocalLoadingCharges(Number(data.bill.local_loading_charges || 0));
          setAmountPaid(totalPaid);

          setPayments(data.payments || []);
      } catch (error) {
        console.error("Error fetching bill details:", error);
        alert(error.message || "Error fetching bill details");
      }
    };

    fetchBillDetails();
  }, [id]);

  const isTaxable = billType === "with_gst";

  const customerOptions = customers.map((customer) => ({
    value: customer.customer_id,
    label: customer.customer_code
      ? `${customer.customer_name} (${customer.customer_code})`
      : customer.customer_name,
  }));
  const productOptions = products.map((product) => ({
    value: product.item_id,
    label: `${product.item_name} (${product.item_code || "N/A"})`,
  }));
  // Shows the customer currently chosen with "Bill this customer"
  const billedId = billedSide === "from" ? bill.fromCustomerId
    : billedSide === "to" ? bill.toCustomerId : null;
  const billedName =
    (billedId !== bill.customerId &&
      customers.find((customer) => customer.customer_id === billedId)?.customer_name) ||
    bill.clientName;
  const isOlderBill = !bill.fromCustomerId && !bill.toCustomerId;

  const renderCustomerField = (side, label) => {
    const customerId = side === "from" ? bill.fromCustomerId : bill.toCustomerId;
    const savedName = side === "from" ? bill.fromName : bill.toName;

    return (
      <div className="bill-field">
        <label htmlFor={`bill-${side}-customer`}>{label}</label>
        {canEdit ? (
          <>
            <Select
              {...selectProps}
              inputId={`bill-${side}-customer`}
              isClearable
              placeholder="Search customer..."
              options={customerOptions}
              value={
                customerId
                  ? customerOptions.find((o) => o.value === customerId) || {
                      value: customerId,
                      label: savedName,
                    }
                  : null
              }
              onChange={(option) => handleCustomerChange(side, option)}
            />
            <label className="bill-side-option">
              <input
                type="radio"
                name="billedSide"
                checked={billedSide === side}
                onChange={() => setBilledSide(side)}
              />
              Bill this customer
            </label>
          </>
        ) : (
          <input id={`bill-${side}-customer`} type="text" value={savedName || "-"} readOnly />
        )}
      </div>
    );
  };

  return (
    <div className={`bill-details-page format-${printFormat}${canEdit ? " is-editing" : ""}`}>
      <div id="printable-bill-details">
        <div className="bill-details-header">
          <h1>
            {canEdit ? "Edit Bill" : "Bill Details & Tax Print View"} ({billType.replace("_", " ").toUpperCase()})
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
                <input type="text" name="clientName" value={billedName} readOnly />
              </div>

              {renderCustomerField("from", "From Customer")}
              {renderCustomerField("to", "To Customer")}

              <div className="bill-field">
                <label>Bill Number</label>
                <input type="text" name="billNumber" value={bill.billNumber} readOnly />
              </div>

              <div className="bill-field">
                <label htmlFor="bill-invoice-number">Invoice Number</label>
                <input
                  id="bill-invoice-number"
                  type="text"
                  maxLength={50}
                  value={bill.invoiceNumber}
                  readOnly={!canEdit}
                  onChange={(e) => setBill((prev) => ({ ...prev, invoiceNumber: e.target.value }))}
                />
              </div>

              <div className="bill-field">
                <label htmlFor="bill-date">Bill Date</label>
                <input
                  id="bill-date"
                  type="date"
                  name="billDate"
                  value={bill.billDate}
                  readOnly={!canEdit}
                  onChange={(e) => setBill((prev) => ({ ...prev, billDate: e.target.value }))}
                />
              </div>

              <div className="bill-field">
                <label>Payment Status</label>
                <input type="text" name="paymentStatus" value={bill.paymentStatus} readOnly />
              </div>
            </div>

            {canEdit && isOlderBill && bill.clientName && (
              <p className="bill-edit-note">
                This older bill only saved one customer ({bill.clientName}). Select the
                From and To customers here so the report prints both correctly.
              </p>
            )}

            <div className="items-section">
              <div className="items-header">
                <h2>Product Details {isTaxable ? "& GST Breakdown" : ""}</h2>
                {canEdit && (
                  <button type="button" className="add-line-button" onClick={addRow}>
                    + Add Product
                  </button>
                )}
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
                      {canEdit && <th>Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isTaxable ? 10 : 7}
                          style={{ textAlign: "center", padding: "15px" }}
                        >
                          No items found for this bill
                        </td>
                      </tr>
                    ) : (
                      items.map((item) => (
                        <tr key={item.id}>
                          <td className="product-cell">
                            {canEdit ? (
                              <Select
                                {...selectProps}
                                aria-label="Product"
                                placeholder="Search product..."
                                options={productOptions}
                                value={
                                  item.item_id
                                    ? productOptions.find((o) => o.value === item.item_id) || {
                                        value: item.item_id,
                                        label: item.productName,
                                      }
                                    : null
                                }
                                onChange={(option) => handleProductChange(item, option)}
                              />
                            ) : (
                              <input type="text" value={item.productName} readOnly />
                            )}
                            {item.error && <div className="line-error">{item.error}</div>}
                          </td>
                          <td>
                            <input
                              type="number"
                              aria-label="Quantity"
                              min="1"
                              step="1"
                              value={item.qty}
                              readOnly={!canEdit}
                              onChange={(e) => handleItemChange(item, { qty: e.target.value })}
                            />
                          </td>
                          <td>
                            {canEdit ? (
                              <select
                                aria-label="UOM"
                                value={item.uom}
                                onChange={(e) => handleItemChange(item, { uom: e.target.value })}
                              >
                                {[...new Set([item.uom, ...UOM_OPTIONS])].map((uom) => (
                                  <option key={uom} value={uom}>{uom}</option>
                                ))}
                              </select>
                            ) : (
                              <input type="text" value={item.uom} readOnly />
                            )}
                          </td>
                          <td>
                            <input
                              type="number"
                              aria-label="Weight in kg"
                              min="0"
                              step="0.001"
                              value={item.weightKg}
                              readOnly={!canEdit}
                              onChange={(e) => handleItemChange(item, { weightKg: e.target.value })}
                            />
                          </td>
                          <td>
                            <div className="price-cell">
                              <input
                                type="number"
                                aria-label={item.perKg ? "Price per kg" : "Price"}
                                min="0"
                                step="0.01"
                                value={item.price}
                                readOnly={!canEdit}
                                onChange={(e) =>
                                  handleItemChange(item, { price: e.target.value, priceEdited: true })
                                }
                              />
                              {item.perKg && <span>/kg</span>}
                            </div>
                          </td>
                          {isTaxable && (
                            <td>
                              <input
                                type="number"
                                aria-label="GST percent"
                                min="0"
                                max="100"
                                step="0.01"
                                value={item.gst}
                                readOnly={!canEdit}
                                onChange={(e) =>
                                  handleItemChange(item, { gst: e.target.value, gstEdited: true })
                                }
                              />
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
                          {canEdit && (
                            <td>
                              <button
                                type="button"
                                className="remove-line-button"
                                onClick={() => removeRow(item)}
                              >
                                Remove
                              </button>
                            </td>
                          )}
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
                  <input type="number" value={totalAmount} readOnly />
                </div>

                {isTaxable && (
                  <div className="amount-field">
                    <label>Total GST (CGST + SGST)</label>
                    <input type="number" value={totalGst} readOnly />
                  </div>
                )}

                <div className="amount-field">
                  <label htmlFor="bill-discount">Discount (₹)</label>
                  <input
                    id="bill-discount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount}
                    readOnly={!canEdit}
                    onChange={(e) => setDiscount(e.target.value)}
                  />
                </div>

                <div className="amount-field">
                  <label htmlFor="bill-loading">Local / Loading Charges</label>
                  <input
                    id="bill-loading"
                    type="number"
                    min="0"
                    step="0.01"
                    value={localLoadingCharges}
                    readOnly={!canEdit}
                    onChange={(e) => setLocalLoadingCharges(e.target.value)}
                  />
                </div>

                <div className="amount-field">
                  <label>Grand Total</label>
                  <input type="number" value={grandTotal} readOnly />
                </div>
              </div>

              <div className="payment-section">
                <div className="amount-field">
                  <label>Amount Paid</label>
                  <input type="number" value={amountPaid} readOnly />
                </div>

                <div className="amount-field">
                  <label>Pending Amount</label>
                  <input type="number" value={pendingAmount} readOnly />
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
          {canEdit && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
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
              {saving ? "Saving..." : "Save Changes"}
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
