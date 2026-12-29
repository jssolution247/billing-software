import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import vete from "../assets/Vete.png";
import "./Receipt.css";
import vetrivelavanLogo from "../assets/Vete.png";
import {
  buildBillingPrintRows,
  formatDateDMY,
  getBillingPrintTotals,
  getTariff,
} from "../utils/billingReport";
import { buildPaymentDetailRows } from "../utils/paymentDetailRows";

function Receipt() {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isExpense = searchParams.get("type") === "expense";
  const isSalary = searchParams.get("type") === "salary";
  const isReport = searchParams.get("type") === "report";
  const printTriggeredRef = useRef(false);

  const [billType, setBillType] = useState("with_gst");
  const [items, setItems] = useState([]);
  const [expenseData, setExpenseData] = useState(null);
  const [salaryData, setSalaryData] = useState(null);
  const reportState = isReport ? location.state || null : null;
  const isBillingReport = isReport && reportState?.reportType === "billing";
  const [bill, setBill] = useState({
    clientName: "",
    billNumber: "",
    billDate: "",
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

  const [payments, setPayments] = useState([]);
  const [companyInfo, setCompanyInfo] = useState({
    name: "VETRIVELVAN TRANSPORT",
    proprietor: "PUSHPARAJ. M",
    address: "No.19/11, Ettiyamman Kovil Street,\nNear Karur Vaishya Bank,\nL.M.Kuppam,\nAmbur-635802,\nTirupathur District",
    gstin: "33ATCPP8634J2ZE",
    pan: "ATCPP8634J",
    stateCode: "33",
    phone: "9894388505",
    bankName: "CANARA BANK",
    accountNo: "120023794939",
    ifsc: "CNRB0000959",
    branch: "AMBUR",
    logo: ""
  });

  useEffect(() => {
    const savedCompany = localStorage.getItem("companyPrintSetup");

    if (savedCompany) {
      try {
        const saved = JSON.parse(savedCompany);

        setCompanyInfo((prev) => ({
          ...prev,
          name: saved.name || prev.name,
          proprietor: saved.proprietor || prev.proprietor,
          address: saved.address || prev.address,
          phone: saved.phone || prev.phone,

          pan: saved.pan || prev.pan,
          gstin: saved.gstin || prev.gstin,
          stateCode: saved.stateCode || prev.stateCode,

          bankName: saved.bankName || prev.bankName,
          accountNo: saved.accountNo || prev.accountNo,
          ifsc: saved.ifsc || prev.ifsc,
          branch: saved.branch || prev.branch,

          logo: saved.logo || prev.logo,
        }));
      } catch (e) {
        console.error("Error parsing company print setup:", e);
      }
    }

    const fetchSalaryDetails = async () => {
      try {
        let matchedSalary = location.state?.salary || null;

        if (!matchedSalary) {
          const response = await api("/api/user-salaries");
          const data = await response.json();
          const list = Array.isArray(data.salaries) ? data.salaries : [];
          matchedSalary =
            list.find((row) => String(row.salary_id) === String(id)) || null;
        }

        if (matchedSalary) {
          setSalaryData(matchedSalary);
          if (!printTriggeredRef.current) {
            printTriggeredRef.current = true;
            setTimeout(() => {
              window.print();
            }, 600);
          }
        }
      } catch (error) {
        console.error("Error fetching salary details:", error);
      }
    };

    const fetchExpenseDetails = async () => {
      try {
        let matchedExpense = location.state?.expense || null;

        if (!matchedExpense) {
          const response = await api("/api/expenses");
          const data = await response.json();
          const list = Array.isArray(data.data) ? data.data : [];
          matchedExpense = list.find(
            (exp) => String(exp.expense_id) === String(id)
          ) || null;
        }

        if (matchedExpense) {
          setExpenseData(matchedExpense);
          if (!printTriggeredRef.current) {
            printTriggeredRef.current = true;
            setTimeout(() => {
              window.print();
            }, 600);
          }
        }
      } catch (error) {
        console.error("Error fetching expense details:", error);
      }
    };

    const fetchBillDetails = async () => {
      try {
        const billId = id || 1;
        const response = await api(`/api/bills/${billId}`);
        const data = await response.json();

        if (data.success && data.bill) {
          const type = data.bill.bill_type || "with_gst";
          setBillType(type);

          setBill({
            clientName: data.bill.clientName || data.bill.customer_name || data.bill.client_name || "N/A",
            billNumber: data.bill.bill_number || `VVT-${String(data.bill.bill_id || billId).padStart(5, "0")}`,
            billDate: data.bill.bill_date ? formatDateDMY(data.bill.bill_date) : "N/A",
            // Older bills have no From / To, only the billed customer
            fromName: data.bill.from_customer_id || data.bill.to_customer_id
              ? data.bill.fromName || "-"
              : data.bill.clientName || "-",
            toName: data.bill.toName || "-",
          });

          setItems((data.items || []).map(item => {
            const cgst = Number(item.cgst_amount || 0);
            const sgst = Number(item.sgst_amount || 0);
            const net = Number(item.net_amount || 0);
            const totalGstAmt = cgst + sgst;
            const gstRate = net > 0 ? (totalGstAmt / net) * 100 : 0;

            return {
              id: item.bill_detail_id || item.item_id,
              productName: item.productName || item.item_name || "Item",
              qty: item.quantity || 0,
              uom: item.uom || "Nos",
              weightKg: Number(item.weight_kg || 0),
              tariff: getTariff(item),
              gst: gstRate.toFixed(0),
              totalPrice: net,
              totalGst: totalGstAmt,
              total: item.total_amount || 0,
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
          if (!printTriggeredRef.current) {
            printTriggeredRef.current = true;
            setTimeout(() => {
              window.print();
            }, 600);
          }
        }
      } catch (error) {
        console.error("Error fetching bill details:", error);
      }
    };

    if (isReport) {
      if (reportState?.reportData?.length && !printTriggeredRef.current) {
        printTriggeredRef.current = true;
        setTimeout(() => {
          window.print();
        }, 600);
      }
    } else if (isSalary) {
      fetchSalaryDetails();
    } else if (isExpense) {
      fetchExpenseDetails();
    } else {
      fetchBillDetails();
    }
  }, [id, isExpense, isReport, isSalary, location.state, reportState]);

  const isTaxable = billType === "with_gst";

  return (
    <div className="receipt-wrapper">

      {/* Top Action Bar */}
      <div className="receipt-actions-bar no-print" style={{ display: "flex", justifyContent: "space-between", marginBottom: "20px", maxWidth: "210mm", margin: "0 auto 20px auto" }}>
        <button
          onClick={() => navigate(-1)}
          style={{ padding: "10px 20px", background: "#4b5563", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold", fontSize: "14px" }}
        >
          ← Back
        </button>
        <button
          onClick={() => window.print()}
          style={{ padding: "10px 20px", background: "#10b981", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold", fontSize: "14px" }}
        >
          Print Receipt
        </button>
      </div>

      {/* A4 Auto-Paginated Container */}
      <div id="printable-receipt" className="receipt-card formal-receipt-sheet">

        {/* ================= CLASSIC HEADER ================= */}
        <div className="formal-receipt-header">
          <div className="formal-receipt-subtitle">
            {isBillingReport
              ? "CASH RECEIPT / DELIVERY RECEIPT"
              : isReport
              ? reportState?.reportType === "expenses"
                ? "GENERAL EXPENSES REPORT"
                : reportState?.reportType === "salaries"
                  ? "SALARY REPORT"
                  : reportState?.reportType === "payment_details"
                    ? "PAYMENT BILL DETAILS REPORT"
                    : "BILLING REPORT"
              : isSalary
                ? "SALARY RECEIPT"
                : isExpense
                  ? "EXPENSE VOUCHER"
                  : "CASH RECEIPT / DELIVERY RECEIPT"}
          </div>

          <div className="formal-receipt-cell">
            Cell.No:{companyInfo.phone}
          </div>

          {isBillingReport && (
            <img
              src={vetrivelavanLogo}
              alt={`${companyInfo.name} logo`}
              className="formal-receipt-logo"
            />
          )}

          <div className={isBillingReport ? "formal-receipt-title-block with-logo" : "formal-receipt-title-block"}>
            <h1 className="formal-receipt-company">{companyInfo.name}</h1>

            <div className="formal-receipt-address">
              {String(companyInfo.address || "")
                .replace(/,\s*\r?\n+/g, ", ")
                .replace(/\r?\n+/g, ", ")}
            </div>
          </div>

          <div className="formal-receipt-meta-wrap">
            {!isReport && !isExpense && !isSalary && (
              <div className="formal-receipt-customer-line">
                <strong>Customer:</strong> {bill.clientName}
              </div>
            )}
            {isSalary && (
              <div className="formal-receipt-customer-line">
                <strong>Employee:</strong> {salaryData?.employee_name || "-"}
                {salaryData?.place ? ` | Place: ${salaryData.place}` : ""}
              </div>
            )}
            {isExpense && (
              <div className="formal-receipt-customer-line">
                <strong>Status:</strong> {expenseData?.status || "-"}
                {expenseData?.remarks ? ` | Remarks: ${expenseData.remarks}` : ""}
              </div>
            )}
            {isReport && !(isBillingReport && !reportState?.fromDate && !reportState?.toDate) && (
              <div className="formal-receipt-customer-line">
                <strong>Period:</strong> {reportState?.fromDate || "All"} to {reportState?.toDate || "All"}
              </div>
            )}

            <table className="formal-meta-box">
              <tbody>
                <tr>
                  <th>Date:</th>
                  <td>
                    {isReport
                      ? new Date().toLocaleDateString("en-GB")
                      : isSalary
                        ? (salaryData?.salary_date ? String(salaryData.salary_date).slice(0, 10) : "-")
                        : isExpense
                          ? (expenseData?.expense_date ? String(expenseData.expense_date).slice(0, 10) : "-")
                          : bill.billDate}
                  </td>
                </tr>
                <tr>
                  <th>{isBillingReport ? "CR.No:" : isReport ? "Records:" : isSalary ? "Slip.No:" : isExpense ? "Voucher:" : "CR.No:"}</th>
                  <td>
                    {isBillingReport
                      ? ""
                      : isReport
                      ? (reportState?.reportData?.length || 0)
                      : isSalary
                        ? `SAL-${String(salaryData?.salary_id || id).padStart(4, "0")}`
                        : isExpense
                          ? (expenseData?.voucher_no || id)
                          : bill.billNumber}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* ================= MAIN TABLE ================= */}
        {isBillingReport ? (
          <table className="formal-grid-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Date</th>
                <th>From</th>
                <th>To</th>
                <th>Invoice.No</th>
                <th>Product</th>
                <th>No.of.Art</th>
                <th>Weight</th>
                <th>Tariff Rs. P</th>
                <th>L.R.Freight Rs. P</th>
                <th>Total Rs.</th>
              </tr>
            </thead>
            <tbody>
              {buildBillingPrintRows(reportState.reportData || []).map((row, index) => (
                <tr key={row.key}>
                  <td className="formal-center">{index + 1}</td>
                  <td className="formal-center">{row.date}</td>
                  <td className="formal-center">{row.from}</td>
                  <td className="formal-center">{row.to}</td>
                  <td className="formal-center">{row.invoiceNo}</td>
                  <td className="formal-center">{row.product}</td>
                  <td className="formal-center">{row.articles}</td>
                  <td className="formal-center">{row.weight}</td>
                  <td className="formal-center">{row.tariff}</td>
                  <td className="formal-right">{Number(row.freight).toFixed(2)}</td>
                  <td className="formal-right">{Math.round(row.total)}</td>
                </tr>
              ))}
            </tbody>
            {(() => {
              const totals = getBillingPrintTotals(reportState.reportData || []);
              const hasExtras = totals.localLoading > 0 || totals.discount > 0;
              return (
                <tfoot>
                  <tr className="formal-summary-row formal-grand-row">
                    <td colSpan={10} className="formal-summary-label">Sub. Total</td>
                    <td className="formal-right"><strong>{Math.round(totals.subTotal)}</strong></td>
                  </tr>
                  {totals.localLoading > 0 && (
                    <tr className="formal-summary-row">
                      <td colSpan={10} className="formal-summary-label">Local/Loading Charges</td>
                      <td className="formal-right">{Math.round(totals.localLoading)}</td>
                    </tr>
                  )}
                  {totals.discount > 0 && (
                    <tr className="formal-summary-row">
                      <td colSpan={10} className="formal-summary-label">Discount</td>
                      <td className="formal-right">{Math.round(totals.discount)}</td>
                    </tr>
                  )}
                  {hasExtras && (
                    <tr className="formal-summary-row formal-grand-row">
                      <td colSpan={10} className="formal-summary-label">Grand Total</td>
                      <td className="formal-right"><strong>{Math.round(totals.grandTotal)}</strong></td>
                    </tr>
                  )}
                </tfoot>
              );
            })()}
          </table>
        ) : isReport && reportState?.reportType === "payment_details" ? (
          <table className="formal-grid-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Date</th>
                <th>Bill Number</th>
                <th>Customer</th>
                <th>Grand Total</th>
                <th>Pending Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                let serial = 0;
                return buildPaymentDetailRows(reportState.reportData || []).map((row) =>
                  row.type === "note" ? (
                    <tr key={row.key}>
                      <td colSpan={7} style={{ fontWeight: "bold", whiteSpace: "normal", wordBreak: "break-word" }}>
                        Note : {row.note}
                      </td>
                    </tr>
                  ) : (
                    <tr key={row.key}>
                      <td className="formal-center">{++serial}</td>
                      <td className="formal-center">{row.bill.bill_date ? String(row.bill.bill_date).slice(0, 10) : "-"}</td>
                      <td className="formal-center">{row.bill.bill_number || "-"}</td>
                      <td>{row.bill.customer_name || "-"}</td>
                      <td className="formal-right">{Number(row.bill.grand_total || 0).toFixed(2)}</td>
                      <td className="formal-right">{Number(row.bill.pending_amount || 0).toFixed(2)}</td>
                      <td className="formal-center">{row.bill.payment_status || "Pending"}</td>
                    </tr>
                  )
                );
              })()}
            </tbody>
            <tfoot>
              <tr className="formal-summary-row formal-grand-row">
                <td colSpan={4} className="formal-summary-label">Total</td>
                <td className="formal-right"><strong>{Number(reportState.overallGrandTotal || 0).toFixed(2)}</strong></td>
                <td className="formal-right"><strong>{Number(reportState.totalPending || 0).toFixed(2)}</strong></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        ) : isReport ? (
          <table className="formal-grid-table">
            <thead>
              {reportState?.reportType === "expenses" ? (
                <tr>
                  <th>S.No</th>
                  <th>Date</th>
                  <th>Voucher.No</th>
                  <th>Expense Name</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>TDS</th>
                  <th>Net Amount</th>
                </tr>
              ) : reportState?.reportType === "salaries" ? (
                <tr>
                  <th>S.No</th>
                  <th>Date</th>
                  <th>Employee</th>
                  <th>Salary Type</th>
                  <th>Place</th>
                  <th>Advance</th>
                  <th>Wages</th>
                  <th>Over Time</th>
                  <th>Salary</th>
                  <th>Sub Total</th>
                </tr>
              ) : (
                <tr>
                  <th>S.No</th>
                  <th>Date</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Invoice.No</th>
                  <th>Subtotal</th>
                  <th>Local/Loading</th>
                  <th>Discount</th>
                  <th>Total Rs.</th>
                  <th>Status</th>
                </tr>
              )}
            </thead>
            <tbody>
              {!reportState?.reportData?.length ? (
                <tr>
                  <td colSpan={reportState?.reportType === "expenses" ? 9 : 10} className="formal-empty-cell">
                    No report data found. Please go back and search the report first.
                  </td>
                </tr>
              ) : (
                reportState.reportData.map((item, idx) =>
                  reportState.reportType === "expenses" ? (
                    <tr key={item.expense_id || idx}>
                      <td className="formal-center">{idx + 1}</td>
                      <td className="formal-center">{item.expense_date ? String(item.expense_date).slice(0, 10) : "-"}</td>
                      <td className="formal-center">{item.voucher_no || "-"}</td>
                      <td>{item.expense_name || "-"}</td>
                      <td>{item.category?.category_name || "-"}</td>
                      <td className="formal-center">{item.expense_type || "-"}</td>
                      <td className="formal-right">{Number(item.amount || 0).toFixed(2)}</td>
                      <td className="formal-right">{Number(item.tds_amount || 0).toFixed(2)}</td>
                      <td className="formal-right"><strong>{Number(item.net_amount || 0).toFixed(2)}</strong></td>
                    </tr>
                  ) : reportState.reportType === "salaries" ? (
                    <tr key={item.salary_id || idx}>
                      <td className="formal-center">{idx + 1}</td>
                      <td className="formal-center">{item.salary_date ? String(item.salary_date).slice(0, 10) : "-"}</td>
                      <td>{item.employee_name || "-"}</td>
                      <td className="formal-center">{item.salary_type || "-"}</td>
                      <td>{item.place || "-"}</td>
                      <td className="formal-right">{Number(item.advance_amount || 0).toFixed(2)}</td>
                      <td className="formal-right">{Number(item.wages || 0).toFixed(2)}</td>
                      <td className="formal-right">{Number(item.over_time || 0).toFixed(2)}</td>
                      <td className="formal-right">{Number(item.salary || 0).toFixed(2)}</td>
                      <td className="formal-right"><strong>{Number(item.sub_total || 0).toFixed(2)}</strong></td>
                    </tr>
                  ) : (
                    <tr key={item.bill_id || item.id || idx}>
                      <td className="formal-center">{idx + 1}</td>
                      <td className="formal-center">{(item.bill_date || item.created_at) ? String(item.bill_date || item.created_at).slice(0, 10) : "-"}</td>
                      <td>{item.customer?.customer_name || item.customer?.name || item.customer_name || "-"}</td>
                      <td>{item.customer?.company_name || "-"}</td>
                      <td className="formal-center">{item.bill_number || "-"}</td>
                      <td className="formal-right">{Number(item.sub_total ?? item.subtotal ?? 0).toFixed(2)}</td>
                      <td className="formal-right">{Number(item.local_loading_charges || 0).toFixed(2)}</td>
                      <td className="formal-right">{Number(item.discount || 0).toFixed(2)}</td>
                      <td className="formal-right"><strong>{Number(item.grand_total || 0).toFixed(2)}</strong></td>
                      <td className="formal-center">{item.payment_status || "Pending"}</td>
                    </tr>
                  )
                )
              )}
            </tbody>
            {reportState?.reportData?.length > 0 && (
              <tfoot>
                {reportState.reportType === "expenses" ? (
                  <tr className="formal-summary-row formal-grand-row">
                    <td colSpan={8} className="formal-summary-label">Overall Net Amount</td>
                    <td className="formal-right"><strong>{Number(reportState.overallGrandTotal || 0).toFixed(2)}</strong></td>
                  </tr>
                ) : reportState.reportType === "salaries" ? (
                  <tr className="formal-summary-row formal-grand-row">
                    <td colSpan={9} className="formal-summary-label">Overall Sub Total</td>
                    <td className="formal-right"><strong>{Number(reportState.overallGrandTotal || 0).toFixed(2)}</strong></td>
                  </tr>
                ) : (
                  <>
                    <tr className="formal-summary-row formal-grand-row">
                      <td colSpan={8} className="formal-summary-label">Grand Total</td>
                      <td className="formal-right"><strong>{Number(reportState.overallGrandTotal || 0).toFixed(2)}</strong></td>
                      <td></td>
                    </tr>
                  </>
                )}
              </tfoot>
            )}
          </table>
        ) : isSalary ? (
          <table className="formal-grid-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Date</th>
                <th>Employee</th>
                <th>Salary Type</th>
                <th>Place</th>
                <th>Advance</th>
                <th>Wages</th>
                <th>Over Time</th>
                <th>Salary</th>
                <th>Sub Total</th>
              </tr>
            </thead>
            <tbody>
              {!salaryData ? (
                <tr>
                  <td colSpan={10} className="formal-empty-cell">Salary details not found</td>
                </tr>
              ) : (
                <tr>
                  <td className="formal-center">1</td>
                  <td className="formal-center">{salaryData.salary_date ? String(salaryData.salary_date).slice(0, 10) : "-"}</td>
                  <td>{salaryData.employee_name || "-"}</td>
                  <td className="formal-center">{salaryData.salary_type || "-"}</td>
                  <td>{salaryData.place || "-"}</td>
                  <td className="formal-right">{Number(salaryData.advance_amount || 0).toFixed(2)}</td>
                  <td className="formal-right">{Number(salaryData.wages || 0).toFixed(2)}</td>
                  <td className="formal-right">{Number(salaryData.over_time || 0).toFixed(2)}</td>
                  <td className="formal-right">{Number(salaryData.salary || 0).toFixed(2)}</td>
                  <td className="formal-right"><strong>{Number(salaryData.sub_total || 0).toFixed(2)}</strong></td>
                </tr>
              )}
            </tbody>
            {salaryData && (
              <tfoot>
                <tr className="formal-summary-row">
                  <td colSpan={9} className="formal-summary-label">Salary</td>
                  <td className="formal-right">{Number(salaryData.salary || 0).toFixed(2)}</td>
                </tr>
                <tr className="formal-summary-row">
                  <td colSpan={9} className="formal-summary-label">Advance Amount</td>
                  <td className="formal-right">{Number(salaryData.advance_amount || 0).toFixed(2)}</td>
                </tr>
                <tr className="formal-summary-row">
                  <td colSpan={9} className="formal-summary-label">Wages</td>
                  <td className="formal-right">{Number(salaryData.wages || 0).toFixed(2)}</td>
                </tr>
                <tr className="formal-summary-row">
                  <td colSpan={9} className="formal-summary-label">Over Time</td>
                  <td className="formal-right">{Number(salaryData.over_time || 0).toFixed(2)}</td>
                </tr>
                <tr className="formal-summary-row formal-grand-row">
                  <td colSpan={9} className="formal-summary-label">Sub Total</td>
                  <td className="formal-right"><strong>{Number(salaryData.sub_total || 0).toFixed(2)}</strong></td>
                </tr>
              </tfoot>
            )}
          </table>
        ) : isExpense ? (
          <table className="formal-grid-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Expense Name</th>
                <th>Category</th>
                <th>Type</th>
                <th>Payment Mode</th>
                <th>Amount</th>
                <th>TDS</th>
                <th>Net Amount</th>
              </tr>
            </thead>
            <tbody>
              {!expenseData ? (
                <tr>
                  <td colSpan={8} className="formal-empty-cell">Expense details not found</td>
                </tr>
              ) : (
                <tr>
                  <td className="formal-center">1</td>
                  <td>{expenseData.expense_name || "-"}</td>
                  <td>{expenseData.category?.category_name || "-"}</td>
                  <td className="formal-center">{expenseData.expense_type || "-"}</td>
                  <td className="formal-center">{expenseData.payment_mode || "-"}</td>
                  <td className="formal-right">{Number(expenseData.amount || 0).toFixed(2)}</td>
                  <td className="formal-right">{Number(expenseData.tds_amount || 0).toFixed(2)}</td>
                  <td className="formal-right"><strong>{Number(expenseData.net_amount || 0).toFixed(2)}</strong></td>
                </tr>
              )}
            </tbody>
            {expenseData && (
              <tfoot>
                <tr className="formal-summary-row">
                  <td colSpan={7} className="formal-summary-label">Amount</td>
                  <td className="formal-right">{Number(expenseData.amount || 0).toFixed(2)}</td>
                </tr>
                <tr className="formal-summary-row">
                  <td colSpan={7} className="formal-summary-label">TDS</td>
                  <td className="formal-right">{Number(expenseData.tds_amount || 0).toFixed(2)}</td>
                </tr>
                <tr className="formal-summary-row formal-grand-row">
                  <td colSpan={7} className="formal-summary-label">Net Amount</td>
                  <td className="formal-right"><strong>{Number(expenseData.net_amount || 0).toFixed(2)}</strong></td>
                </tr>
              </tfoot>
            )}
          </table>
        ) : (
          <>
            <table className="formal-grid-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Date</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Invoice.No</th>
                  <th>Product</th>
                  <th>No.of.Art</th>
                  <th>Weight</th>
                  <th>Tariff Rs. P</th>
                  {isTaxable && <th>GST %</th>}
                  {isTaxable && <th>Net</th>}
                  {isTaxable && <th>GST</th>}
                  <th>Total Rs.</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={isTaxable ? 13 : 10} className="formal-empty-cell">
                      No items found for this bill
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="formal-center">{idx + 1}</td>
                      <td className="formal-center">{bill.billDate}</td>
                      <td>{bill.fromName}</td>
                      <td>{bill.toName}</td>
                      <td className="formal-center">{bill.billNumber}</td>
                      <td>{item.productName}</td>
                      <td className="formal-center">{item.qty}</td>
                      <td className="formal-center">{item.weightKg || "-"}</td>
                      <td className="formal-center">{item.tariff}</td>
                      {isTaxable && <td className="formal-center">{item.gst}%</td>}
                      {isTaxable && <td className="formal-right">{Number(item.totalPrice).toFixed(2)}</td>}
                      {isTaxable && <td className="formal-right">{Number(item.totalGst).toFixed(2)}</td>}
                      <td className="formal-right">{Number(item.total).toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="formal-summary-row">
                  <td colSpan={isTaxable ? 12 : 9} className="formal-summary-label">Sub. Total</td>
                  <td className="formal-right"><strong>{totals.totalAmount.toFixed(2)}</strong></td>
                </tr>
                {isTaxable && (
                  <tr className="formal-summary-row">
                    <td colSpan={12} className="formal-summary-label">Total GST (CGST + SGST)</td>
                    <td className="formal-right">{totals.totalGst.toFixed(2)}</td>
                  </tr>
                )}
                <tr className="formal-summary-row">
                  <td colSpan={isTaxable ? 12 : 9} className="formal-summary-label">Discount</td>
                  <td className="formal-right">{Number(totals.discount || 0).toFixed(2)}</td>
                </tr>
                <tr className="formal-summary-row">
                  <td colSpan={isTaxable ? 12 : 9} className="formal-summary-label">Local/Loading Charges</td>
                  <td className="formal-right">{Number(totals.localLoadingCharges || 0).toFixed(2)}</td>
                </tr>
                <tr className="formal-summary-row formal-grand-row">
                  <td colSpan={isTaxable ? 12 : 9} className="formal-summary-label">Grand Total</td>
                  <td className="formal-right"><strong>{totals.total.toFixed(2)}</strong></td>
                </tr>
              </tfoot>
            </table>

            <div className="formal-payment-summary">
              <span><strong>Amount Paid:</strong> ₹{totals.amountPaid.toFixed(2)}</span>
              <span><strong>Pending Amount:</strong> ₹{totals.pendingAmount.toFixed(2)}</span>
              {payments.length > 0 && (
                <span>
                  <strong>Last Payment:</strong> ₹{Number(payments[0].amount_paid || 0).toFixed(2)} ({payments[0].payment_method || "Cash"})
                </span>
              )}
            </div>

            {payments.some((p) => p.note) && (
              <div className="formal-payment-summary" style={{ marginTop: "6px" }}>
                <span>
                  <strong>Note:</strong>{" "}
                  {payments
                    .filter((p) => p.note)
                    .map((p) =>
                      payments.length > 1
                        ? `${p.note} (₹${Number(p.amount_paid || 0).toFixed(2)})`
                        : p.note
                    )
                    .join(" | ")}
                </span>
              </div>
            )}
          </>
        )}

        {/* ================= BANK DETAILS & SIGNATURE ================= */}
        <div className="formal-footer-grid">
          <table className="formal-bank-table">
            <thead>
              <tr>
                <th colSpan={2}>{companyInfo.name} BANK DETAILS</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>BANK NAME</td>
                <td>: {companyInfo.bankName}</td>
              </tr>
              <tr>
                <td>ACCOUNT NO</td>
                <td>: {companyInfo.accountNo}</td>
              </tr>
              <tr>
                <td>IFSC CODE</td>
                <td>: {companyInfo.ifsc}</td>
              </tr>
              <tr>
                <td>BRANCH</td>
                <td>: {companyInfo.branch}</td>
              </tr>
            </tbody>
          </table>

          <div className="formal-signature-box">
            <div>For {companyInfo.name}</div>
            <div className="formal-signature-label">Signature</div>
          </div>
        </div>
      </div>

      {/* Multi-page A4 Print CSS rules */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          html, body, #root,
          .app-layout, .app-content-wrapper, .app-content, .receipt-wrapper {
            display: block !important;
            position: static !important;
            width: 100% !important;
            max-width: none !important;
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          aside, nav, footer, .sidebar, .app-footer, .receipt-actions-bar, .print-btn, .no-print {
            display: none !important;
          }
          #printable-receipt,
          #printable-receipt * {
            visibility: visible !important;
          }
          #printable-receipt {
            position: static !important;
            display: block !important;
            width: 100% !important;
            max-width: none !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #printable-receipt table thead {
            display: table-header-group;
          }
          #printable-receipt table tfoot {
            display: table-row-group;
          }
          #printable-receipt table tr {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>
    </div>
  );
}

export default Receipt;