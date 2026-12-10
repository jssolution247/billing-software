import { useState, useEffect } from "react";
import { useFeedback } from "../../components/Feedback";
import { api } from "../../api/client";
import "./Payment.css";


function Payment({ onClose, bill }) {
  const { toast } = useFeedback();
  const [form, setForm] = useState({
    clientName: "",
    billDate: "",
    billNumber: "",
    pendingAmount: "",
    paidAmount: "",
    paymentDate: new Date().toISOString().split("T")[0],
    amount: "",
    paymentMode: "",
    refNumber: "",
    note: "",
  });

  // Populate form fields automatically when the bill prop changes/loads
  useEffect(() => {
    if (bill) {
      setForm((prev) => ({
        ...prev,
        clientName: bill.customerName || "",
        billDate: bill.billDate || "",
        billNumber: bill.billNumber || "",
        pendingAmount: bill.pending || 0,
        paidAmount: bill.amountPaid || 0,
        amount: bill.pending || "", // Default payment amount to remaining pending balance
      }));
    }
  }, [bill]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    const billId = bill ? (bill.id || bill.bill_id) : 1;
    const trimmedNote = String(form.note || "").trim();

    if (!trimmedNote) {
      toast.warning("Please enter a note.");
      return;
    }

    try {
      const response = await api("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          bill_id: billId,
          amount_paid: Number(form.amount),
          payment_method: form.paymentMode,
          transaction_reference: form.refNumber,
          payment_date: form.paymentDate,
          note: trimmedNote,
        }),
      });

      const data = await response.json();

      if (data.success) {
        toast.success("Payment recorded successfully");
        if (onClose) onClose();
        window.location.reload();
      } else {
        toast.error("Failed to record payment: " + data.error);
      }
    } catch (error) {
      console.error("Error connecting to backend:", error);
      toast.error("Could not connect to the backend server.");
    }
  };

  return (
    <div className="payment-overlay">
      <div className="payment-popup">

        {/* Close Button */}
        <button className="payment-close" onClick={onClose} type="button">
          ×
        </button>

        <form onSubmit={handlePaymentSubmit}>
          {/* Top Fields */}
          <div className="payment-top-row">
            <div className="payment-field">
              <label>Client Name</label>
              <input 
                type="text" 
                name="clientName"
                value={form.clientName}
                readOnly
              />
            </div>

            <div className="payment-field">
              <label>Bill Date</label>
              <input 
                type="date" 
                name="billDate"
                value={form.billDate}
                readOnly
              />
            </div>
          </div>

          <div className="payment-top-row">
            <div className="payment-field">
              <label>Bill Number</label>
              <input 
                type="text" 
                name="billNumber"
                value={form.billNumber}
                readOnly
              />
            </div>

            <div className="payment-field">
              <label>Pending</label>
              <input 
                type="number" 
                name="pendingAmount"
                value={form.pendingAmount}
                readOnly
              />
            </div>
          </div>

          <div className="payment-top-row">
            <div className="payment-field">
              <label>Paid Amount</label>
              <input 
                type="number" 
                name="paidAmount"
                value={form.paidAmount}
                readOnly
              />
            </div>

            <div className="payment-field">
              <label>Pending</label>
              <input 
                type="number" 
                value={form.pendingAmount} 
                readOnly 
              />
            </div>
          </div>

          {/* Payment Details */}
          <div className="payment-details">
            <div className="payment-detail-field">
              <label>Payment Date</label>
              <input 
                type="date" 
                name="paymentDate"
                value={form.paymentDate}
                onChange={handleChange}
                required
              />
            </div>

            <div className="payment-detail-field">
              <label>Amount</label>
              <input 
                type="number" 
                name="amount"
                value={form.amount}
                onChange={handleChange}
                required
              />
            </div>

            <div className="payment-detail-field">
              <label>Payment Mode</label>
              <select 
                name="paymentMode"
                value={form.paymentMode}
                onChange={handleChange}
                required
              >
                <option value="">Select</option>
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank">Bank</option>
                <option value="Card">Card</option>
              </select>
            </div>

            <div className="payment-detail-field">
              <label>Ref Number</label>
              <input 
                type="text" 
                name="refNumber"
                value={form.refNumber}
                onChange={handleChange}
              />
            </div>

            <div className="payment-detail-field">
              <label>
                Note : <span style={{ color: "#dc2626" }}>*</span>
              </label>
              <input
                type="text"
                name="note"
                value={form.note}
                onChange={handleChange}
                placeholder="Enter note"
                required
              />
            </div>
          </div>

          {/* Payment Button */}
          <div className="payment-submit-container">
            <button type="submit" className="payment-submit">
              Payment
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}

export default Payment;