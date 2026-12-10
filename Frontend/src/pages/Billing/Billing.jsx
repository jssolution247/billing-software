import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Payment from "./Payment";
import { api } from "../../api/client";
import {
  Eye,
  Pencil,
  Trash2,
  Receipt,
  CreditCard
} from "lucide-react";
import "./Billing.css";

function Billing() {
  const navigate = useNavigate();

  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [activeTab, setActiveTab] = useState("all"); // 'all', 'with_gst', 'without_gst', 'direct'
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const recordsPerPage = 8;

  
  // Individual payment popup
  const [showPayment, setShowPayment] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);

  // Multiple bill selection
  const [selectedBillIds, setSelectedBillIds] = useState([]);


  const handleDeleteBill = async (bill) => {
    const confirmDelete = window.confirm(
        `Are you sure you want to delete bill ${bill.billNumber}?`
    );

    if (!confirmDelete) return;

    try {
        const response = await api(`/api/bills/${bill.id}`, {
            method: "DELETE",
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || "Failed to delete bill");
        }

        // Keep the bill visible and update its deleted status
        setBills((prevBills) =>
            prevBills.map((b) =>
                b.id === bill.id
                    ? { ...b, status: 2 }
                    : b
            )
        );

        setSelectedBillIds((prevIds) =>
            prevIds.filter((id) => id !== bill.id)
        );

        alert("Bill deleted successfully!");

    } catch (error) {
        console.error("Delete bill error:", error);
        alert(error.message || "Failed to delete bill");
    }
};

  // Fetch bills from backend MySQL database on load
  useEffect(() => {
    
    api("/api/bills")
      .then((res) => res.json())
      .then((data) => {
        
        if (data.success) {
          const formattedBills = data.bills.map((b) => {
  const rawDate = b.bill_date || b.billDate || b.created_at || "";

  let formattedDate = "";

  if (rawDate) {
    const dateString = String(rawDate).substring(0, 10);

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [year, month, day] = dateString.split("-");
      formattedDate = `${day}-${month}-${year}`;
    }
  }

  
  return {
    id: b.bill_id,
    billDate: formattedDate,
    billNumber:
      typeof b.bill_number === "string" && b.bill_number.trim()
        ? b.bill_number
        : `VVT-${String(b.bill_id).padStart(4, "0")}`,
    customerName: b.customer_name || "Walk-in",
    totalAmount: Number(b.total_amount || b.grand_total || 0),
    amountPaid: Number(b.amount_paid || 0),
    pending: Number(b.pending || 0),
    billType: b.bill_type
      ? b.bill_type.trim().toLowerCase()
      : "with_gst",
      status: b.status,
  };
});

setBills(formattedBills);
        }
      })
      .catch((err) => console.error("Error fetching bills:", err));
  }, []);

  // Reset pagination back to page 1 when tab, search, or date filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search, fromDate, toDate]);

  
  // =========================
  // TABS, SEARCH & DATE FILTERING
  // =========================

  
const filteredBills = bills.filter((bill) => {
  const matchesTab =
    activeTab === "all" || bill.billType === activeTab;

  const value = search.toLowerCase();

  const searchMatch =
    String(bill.billNumber ?? "").toLowerCase().includes(value) ||
    String(bill.customerName ?? "").toLowerCase().includes(value);

  const billDateObj = bill.billDate ? new Date(bill.billDate) : null;
  const fromDateObj = fromDate ? new Date(fromDate) : null;
  const toDateObj = toDate ? new Date(toDate) : null;

  let dateMatch = true;

  if (billDateObj) {
    if (fromDateObj && billDateObj < fromDateObj) {
      dateMatch = false;
    }

    if (toDateObj && billDateObj > toDateObj) {
      dateMatch = false;
    }
  } else if (fromDate || toDate) {
    dateMatch = false;
  }

  return matchesTab && searchMatch && dateMatch;
});


  // =========================
  // PAGINATION SLICING
  // =========================

  const totalPages = Math.ceil(filteredBills.length / recordsPerPage) || 1;
  const indexOfLastRecord = currentPage * recordsPerPage;
  const indexOfFirstRecord = indexOfLastRecord - recordsPerPage;
  const currentBills = filteredBills.slice(indexOfFirstRecord, indexOfLastRecord);

  
  const selectableVisibleIds = currentBills
    .filter((bill) => bill.pending > 0 && Number(bill.status) !== 2)
    .map((bill) => bill.id);

  const toggleBillSelection = (billId) => {
    const targetBill = bills.find((bill) => bill.id === billId);
    if (!targetBill || targetBill.pending <= 0 || Number(targetBill.status) === 2) {
      return;
    }

    setSelectedBillIds((prev) =>
      prev.includes(billId)
        ? prev.filter((id) => id !== billId)
        : [...prev, billId]
    );
  };

  const toggleSelectAll = () => {
    const allVisibleSelected =
      selectableVisibleIds.length > 0 &&
      selectableVisibleIds.every((id) => selectedBillIds.includes(id));

    setSelectedBillIds((prev) =>
      allVisibleSelected
        ? prev.filter((id) => !selectableVisibleIds.includes(id))
        : [...new Set([...prev, ...selectableVisibleIds])]
    );
  };

  const selectedBills = bills.filter((bill) =>
    selectedBillIds.includes(bill.id)
  );

  const selectedOutstanding = selectedBills.reduce(
    (total, bill) => total + Math.max(0, bill.pending),
    0
  );

  const handleBulkPayment = () => {
  if (selectedBills.length === 0) {
    alert("Please select at least one bill.");
    return;
  }

  if (selectedBills.some((bill) => bill.pending <= 0)) {
    alert("Please select only bills with an outstanding balance.");
    return;
  }

  navigate("/billing/bulk-payment", {
    state: { bills: selectedBills },
  });
};

  // =========================
  // OPEN PAYMENT POPUP
  // =========================

  const handlePayment = (bill) => {
    setSelectedBill(bill);
    setShowPayment(true);
  };

  // =========================
  // CLOSE PAYMENT POPUP
  // =========================

  const closePayment = () => {
    setShowPayment(false);
    setSelectedBill(null);
  };

  return (
    <div className="billing-page">

      {/* =========================
          TOP HEADER
      ========================= */}

      <div className="billing-top">
        <div className="breadcrumb">
          Billing<span>›</span>
        </div>

        <button
          className="add-bill-button"
          onClick={() => navigate("/billing/add")}
        >
          + Add Bill
        </button>
      </div>

      {/* =========================
          BILL TYPE FILTER TABS
      ========================= */}

      <div className="billing-tabs" style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        <button
          onClick={() => setActiveTab("all")}
          style={{
            padding: "8px 16px",
            background: activeTab === "all" ? "#007bff" : "#f8f9fa",
            color: activeTab === "all" ? "#fff" : "#333",
            border: "1px solid #ddd",
            borderRadius: "4px",
            cursor: "pointer",
            fontWeight: "600"
          }}
        >
          All Bills
        </button>
        <button
          onClick={() => setActiveTab("with_gst")}
          style={{
            padding: "8px 16px",
            background: activeTab === "with_gst" ? "#007bff" : "#f8f9fa",
            color: activeTab === "with_gst" ? "#fff" : "#333",
            border: "1px solid #ddd",
            borderRadius: "4px",
            cursor: "pointer",
            fontWeight: "600"
          }}
        >
          With GST
        </button>
        <button
          onClick={() => setActiveTab("without_gst")}
          style={{
            padding: "8px 16px",
            background: activeTab === "without_gst" ? "#007bff" : "#f8f9fa",
            color: activeTab === "without_gst" ? "#fff" : "#333",
            border: "1px solid #ddd",
            borderRadius: "4px",
            cursor: "pointer",
            fontWeight: "600"
          }}
        >
          Without GST
        </button>
        <button
          onClick={() => setActiveTab("direct")}
          style={{
            padding: "8px 16px",
            background: activeTab === "direct" ? "#007bff" : "#f8f9fa",
            color: activeTab === "direct" ? "#fff" : "#333",
            border: "1px solid #ddd",
            borderRadius: "4px",
            cursor: "pointer",
            fontWeight: "600"
          }}
        >
          Direct Bills
        </button>
      </div>

      {/* =========================
          SEARCH AREA
      ========================= */}

      <div className="billing-search">
        <div className="search-field">
          <label>Search Bill</label>
          <input
            type="text"
            placeholder="Search by customer or bill no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="date-field">
          <label>From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </div>

        <div className="date-field">
          <label>To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </div>
      </div>


  {selectedBillIds.length > 0 && (
    <div style={{ marginBottom: "16px" }}>
      <p>
        Selected bills: {selectedBills.length} |
        Balance: ₹{selectedOutstanding.toLocaleString("en-IN")}
      </p>

      <button
        type="button"
        onClick={handleBulkPayment}
        className="add-bill-button"
      >
        Pay Selected Bills
      </button>

      <button
        type="button"
        onClick={() => setSelectedBillIds([])}
        style={{ marginLeft: "10px" , padding: "8px 16px", background: "#f8f9fa", color: "#333", border: "1px solid #ddd", borderRadius: "4px", cursor: "pointer" }}
      >
        Clear Selection
      </button>
    </div>
  )}

      {/* =========================
          BILLING TABLE
      ========================= */}

      <div className="billing-table-container">
        <table className="billing-table">
          <thead>
            <tr>
            
  <th>
    <input
      type="checkbox"
      aria-label="Select all visible pending bills"
      checked={
        selectableVisibleIds.length > 0 &&
        selectableVisibleIds.every((id) =>
          selectedBillIds.includes(id)
        )
      }
      disabled={selectableVisibleIds.length === 0}
      onChange={toggleSelectAll}
    />
  </th>

              <th>Bill Date</th>
              <th>Bill Number</th>
              <th>Customer Name</th>
              <th>Type</th>
              <th>Total Amount</th>
              <th>Amount Paid</th>
              <th>Pending</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {currentBills.length === 0 ? (
              <tr>
                <td
                  colSpan="8"
                  className="no-bills"
                >
                  No bills found
                </td>
              </tr>
            ) : (
              currentBills.map((bill) => (
                <tr
      key={bill.id}
      className={Number(bill.status) === 2 ? "deleted-bill" : ""}
    >      
  <td>
    <input
      type="checkbox"
      aria-label={`Select bill ${bill.billNumber}`}
      checked={selectedBillIds.includes(bill.id)}
      onChange={() => toggleBillSelection(bill.id)}
      disabled={bill.pending <= 0 || Number(bill.status) === 2}
    />
  </td>

                  <td>{bill.billDate}</td>
                  <td>{bill.billNumber}</td>
                  <td>{bill.customerName}</td>
                  <td style={{ textTransform: "uppercase", fontSize: "11px", fontWeight: "bold" }}>
                    {bill.billType.replace("_", " ")}
                  </td>
                  <td>₹ {bill.totalAmount.toLocaleString()}</td>
                  <td>₹ {bill.amountPaid.toLocaleString()}</td>
                  <td>₹ {bill.pending.toLocaleString()}</td>

               <td>
  <div className="action-buttons">

    <button
      className="action-icon view"
      title="View"
      onClick={() => navigate(`/billing/details/${bill.id}`)}
    >
      <Eye size={16} />
    </button>

    {Number(bill.status) !== 2 && (
      <>
        <button
          className="action-icon edit"
          title="Edit"
          onClick={() =>
            navigate(`/billing/details/${bill.id}?mode=edit`)
          }
        >
          <Pencil size={16} />
        </button>

        <button
          className="action-icon receipt"
          title="Receipt"
          onClick={() => navigate(`/receipt/${bill.id}`)}
        >
          <Receipt size={16} />
        </button>

        <button
          className="action-icon payment"
          title="Payment"
          onClick={() => handlePayment(bill)}
        >
          <CreditCard size={16} />
        </button>

        <button
          className="action-icon delete"
          title="Delete"
          onClick={() => handleDeleteBill(bill)}
        >
          <Trash2 size={16} />
        </button>
      </>
    )}

    {Number(bill.status) === 2 && (
      <span className="deleted-label">DELETED</span>
    )}

  </div>
</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* =========================
          PAGINATION
      ========================= */}

      <div className="pagination" style={{ display: "flex", gap: "5px", alignItems: "center", marginTop: "20px" }}>
        <button 
          onClick={() => setCurrentPage(1)} 
          disabled={currentPage === 1}
          style={{ padding: "6px 12px", cursor: currentPage === 1 ? "not-allowed" : "pointer" }}
        >
          « First
        </button>

        <button 
          onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))} 
          disabled={currentPage === 1}
          style={{ padding: "6px 12px", cursor: currentPage === 1 ? "not-allowed" : "pointer" }}
        >
          Prev
        </button>

        {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => (
          <button
            key={number}
            onClick={() => setCurrentPage(number)}
            className={currentPage === number ? "active-page" : ""}
            style={{
              padding: "6px 12px",
              background: currentPage === number ? "#007bff" : "#f8f9fa",
              color: currentPage === number ? "#fff" : "#333",
              border: "1px solid #ddd",
              cursor: "pointer",
              borderRadius: "4px"
            }}
          >
            {number}
          </button>
        ))}

        <button 
          onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))} 
          disabled={currentPage === totalPages}
          style={{ padding: "6px 12px", cursor: currentPage === totalPages ? "not-allowed" : "pointer" }}
        >
          Next
        </button>

        <button 
          onClick={() => setCurrentPage(totalPages)} 
          disabled={currentPage === totalPages}
          style={{ padding: "6px 12px", cursor: currentPage === totalPages ? "not-allowed" : "pointer" }}
        >
          Last »
        </button>
      </div>

      {/* =========================
          PAYMENT POPUP
      ========================= */}

      {showPayment && (
        <Payment
          bill={selectedBill}
          onClose={closePayment}
        />
      )}

    </div>
  );
}

export default Billing;