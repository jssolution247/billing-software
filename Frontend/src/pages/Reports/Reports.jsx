import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import "./Reports.css";
import { buildPaymentDetailRows } from "../../utils/paymentDetailRows";
import { formatDateDMY, getBillFrom, getBillTo } from "../../utils/billingReport";

const REPORT_OPTIONS = [
  { value: "billing", label: "Billing Report" },
  { value: "expenses", label: "General Expenses Report" },
  { value: "salaries", label: "Salary Report" },
  { value: "payment_details", label: "Payment Bill Details Report" },
];

function SearchableSelect({
  id,
  label,
  placeholder,
  searchText,
  selectedValue,
  options,
  onSearchChange,
  onSelect,
  disabled = false,
  emptyMessage = "No matching options found.",
  className = "",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setIsFiltering(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  const visibleOptions = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!isFiltering || !query) return options;

    return options.filter((option) => {
      const text = `${option.label} ${option.meta || ""}`.toLowerCase();
      return text.includes(query);
    });
  }, [options, searchText, isFiltering]);

  return (
    <div ref={containerRef} className={`report-searchable-field ${className}`.trim()}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        value={searchText}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        onFocus={() => {
          setIsOpen(true);
          setIsFiltering(false);
        }}
        onChange={(event) => {
          setIsOpen(true);
          setIsFiltering(true);
          onSearchChange(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setIsOpen(false);
            setIsFiltering(false);
          }
        }}
      />

      {isOpen && !disabled && (
        <ul className="report-search-dropdown" role="listbox">
          {visibleOptions.length > 0 ? (
            visibleOptions.map((option) => {
              const isSelected = String(selectedValue) === String(option.value);
              return (
                <li
                  key={option.value || "__all__"}
                  role="option"
                  aria-selected={isSelected}
                  className={isSelected ? "selected" : ""}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    onSelect(option);
                    setIsOpen(false);
                    setIsFiltering(false);
                  }}
                >
                  <span>{option.label}</span>
                  {option.meta && <small>{option.meta}</small>}
                </li>
              );
            })
          ) : (
            <li className="report-search-empty">{emptyMessage}</li>
          )}
        </ul>
      )}
    </div>
  );
}

function Reports() {
  const navigate = useNavigate();
  const [reportType, setReportType] = useState("billing");
  const [reportSearch, setReportSearch] = useState("Billing Report");
  const [paymentStatus, setPaymentStatus] = useState("");

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Dropdown data
  const [customers, setCustomers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [employees, setEmployees] = useState([]);

  // Selected dropdown values
  const [selectedFromCustomer, setSelectedFromCustomer] = useState("");
  const [fromCustomerSearch, setFromCustomerSearch] = useState("");
  const [selectedToCustomer, setSelectedToCustomer] = useState("");
  const [toCustomerSearch, setToCustomerSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");

  // Report data
  const [reportData, setReportData] = useState([]);

  const [loading, setLoading] = useState(false);
  const [dropdownLoading, setDropdownLoading] = useState(false);
  const [error, setError] = useState("");

  // ==============================
  // LOAD CUSTOMER DROPDOWN
  // ==============================

  const loadCustomers = async () => {
    try {
      const response = await api("/api/customers");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to load customers");
      }

      console.log("Customers:", result.customers);

      setCustomers(result.customers || []);
    } catch (error) {
      console.error("Customer loading error:", error);
      setError(error.message);
    }
  };

  // ==============================
  // LOAD COMPANY DROPDOWN
  // ==============================

  const loadCompanies = async () => {
    try {
      const response = await api("/api/reports/companies");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to load companies");
      }

      setCompanies(Array.isArray(result.data) ? result.data : []);
    } catch (error) {
      console.error("Company loading error:", error);
      setError(error.message);
    }
  };

  // ==============================
  // LOAD EXPENSE CATEGORIES
  // ==============================

  const loadCategories = async () => {
    try {
      const response = await api(
        "/api/expenses/categories?status=ACTIVE"
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to load categories"
        );
      }

      setCategories(
        Array.isArray(result.data)
          ? result.data
          : []
      );
    } catch (error) {
      setError(error.message);
    }
  };

  // ==============================
  // LOAD EMPLOYEE DROPDOWN
  // ==============================

  const loadEmployees = async () => {
    try {
      const response = await api("/api/employees");
      const result = await response.json();

      if (response.ok && result.success) {
        setEmployees(Array.isArray(result.employees) ? result.employees : []);
      }
    } catch (error) {
      console.error("Employee loading error:", error);
    }
  };

  // Load dropdown data when page opens
  useEffect(() => {
    const loadDropdowns = async () => {
      setDropdownLoading(true);

      await Promise.all([
        loadCustomers(),
        loadCompanies(),
        loadCategories(),
        loadEmployees(),
      ]);

      setDropdownLoading(false);
    };

    loadDropdowns();

    // Reload customers when the user comes back to this tab, so customers
    // added on another screen appear without refreshing the page.
    const handleWindowFocus = () => {
      loadCustomers();
    };

    window.addEventListener("focus", handleWindowFocus);
    return () => {
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, []);

  // ==============================
  // LOAD BILLING REPORT
  // ==============================

  const loadBillingReport = async () => {
    const params = new URLSearchParams();

    if (fromDate) params.append("fromDate", fromDate);
    if (toDate) params.append("toDate", toDate);

    if (selectedFromCustomer) {
      params.append("from_customer_id", selectedFromCustomer);
    }

    if (selectedToCustomer) {
      params.append("to_customer_id", selectedToCustomer);
    }

    if (paymentStatus) {
      params.append("payment_status", paymentStatus);
    }

    const response = await api(
      `/api/reports/billing?${params.toString()}`
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Failed to load billing report"
      );
    }

    // Older bills have no From / To saved. When one is found through the
    // "To" filter, its customer belongs in the To column.
    const bills = Array.isArray(result.data) ? result.data : [];
    setReportData(
      bills.map((bill) => ({
        ...bill,
        matchedAsTo:
          Boolean(selectedToCustomer) &&
          !selectedFromCustomer &&
          !bill.from_customer_id &&
          !bill.to_customer_id,
      }))
    );
  };

  // ==============================
  // LOAD EXPENSE REPORT
  // ==============================

  const loadExpensesReport = async () => {
    const params = new URLSearchParams();

    if (fromDate) params.append("fromDate", fromDate);
    if (toDate) params.append("toDate", toDate);

    if (selectedCategory) {
      params.append("category_id", selectedCategory);
    }

    const response = await api(
      `/api/reports/expenses?${params.toString()}`
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Failed to load expenses report"
      );
    }

    setReportData(
      Array.isArray(result.data) ? result.data : []
    );
  };

  // ==============================
  // LOAD SALARY REPORT
  // ==============================

  const loadSalaryReport = async () => {
    const params = new URLSearchParams();

    if (fromDate) params.append("fromDate", fromDate);
    if (toDate) params.append("toDate", toDate);

    if (selectedEmployee) {
      params.append("employee_id", selectedEmployee);
    }

    const response = await api(
      `/api/reports/salaries?${params.toString()}`
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Failed to load salary report"
      );
    }

    setReportData(
      Array.isArray(result.data) ? result.data : []
    );
  };

  const loadPaymentDetailsReport = async () => {
    const params = new URLSearchParams();
    if (fromDate) params.append("fromDate", fromDate);
    if (toDate) params.append("toDate", toDate);
    if (selectedFromCustomer) params.append("customer_id", selectedFromCustomer);
    if (paymentStatus) params.append("payment_status", paymentStatus);

    const response = await api(`/api/reports/payment-details?${params.toString()}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Failed to load payment bill details report");
    setReportData(Array.isArray(result.data) ? result.data : []);
  };

  // ==============================
  // SEARCH REPORT
  // ==============================

  const handleSearch = async () => {
    try {
      setLoading(true);
      setError("");
      setReportData([]);

      if (!reportType) {
        throw new Error("Please select a valid report");
      }

      if (
        reportType === "billing" &&
        fromCustomerSearch.trim() &&
        fromCustomerSearch.trim().toLowerCase() !== "all customers" &&
        !selectedFromCustomer
      ) {
        throw new Error("Please select a valid From Customer");
      }

      if (
        reportType === "billing" &&
        toCustomerSearch.trim() &&
        toCustomerSearch.trim().toLowerCase() !== "all customers" &&
        !selectedToCustomer
      ) {
        throw new Error("Please select a valid To Customer");
      }

      if (
        reportType === "expenses" &&
        categorySearch.trim() &&
        categorySearch.trim().toLowerCase() !== "all categories" &&
        !selectedCategory
      ) {
        throw new Error("Please select a valid expense category");
      }

      if (
        reportType === "salaries" &&
        employeeSearch.trim() &&
        employeeSearch.trim().toLowerCase() !== "all employees" &&
        !selectedEmployee
      ) {
        throw new Error("Please select a valid employee");
      }

      if (fromDate && toDate && fromDate > toDate) {
        throw new Error(
          "From Date cannot be after To Date"
        );
      }

      if (
        reportType === "payment_details" &&
        fromCustomerSearch.trim() &&
        fromCustomerSearch.trim().toLowerCase() !== "all customers" &&
        !selectedFromCustomer
      ) {
        throw new Error("Please select a valid Customer");
      }

      if (reportType === "billing") {
        await loadBillingReport();
      } else if (reportType === "payment_details") {
        await loadPaymentDetailsReport();
      } else if (reportType === "salaries") {
        await loadSalaryReport();
      } else {
        await loadExpensesReport();
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  // ==============================
  // CHANGE REPORT TYPE
  // ==============================

  const handleReportChange = (value, label = "") => {
    setReportType(value);
    if (label) {
      setReportSearch(label);
    }

    setSelectedFromCustomer("");
    setFromCustomerSearch("");
    setSelectedToCustomer("");
    setToCustomerSearch("");
    setSelectedCategory("");
    setCategorySearch("");
    setSelectedEmployee("");
    setEmployeeSearch("");
    setPaymentStatus("");

    setReportData([]);
    setError("");
  };

  const customerOptions = useMemo(
    () => [
      { value: "", label: "All Customers" },
      ...customers.map((customer) => ({
        value: String(customer.customer_id),
        label: customer.customer_code
          ? `${customer.customer_name} (${customer.customer_code})`
          : customer.customer_name
      })),
    ],
    [customers]
  );

  const companyOptions = useMemo(
    () => [
      { value: "", label: "All Companies" },
      ...companies.map((company) => ({
        value: company.company_name,
        label: company.company_name,
      })),
    ],
    [companies]
  );

  const categoryOptions = useMemo(
    () => [
      { value: "", label: "All Categories" },
      ...categories.map((category) => ({
        value: String(category.category_id),
        label: category.category_name,
        meta:
          category.category_type === "DIRECT"
            ? "Direct"
            : category.category_type === "INDIRECT"
              ? "Indirect"
              : "",
      })),
    ],
    [categories]
  );

  const employeeOptions = useMemo(
    () => [
      { value: "", label: "All Employees" },
      ...employees.map((emp) => ({
        value: String(emp.employee_id),
        label: emp.employee_name,
        meta: emp.role_name || "",
      })),
    ],
    [employees]
  );

  const handleReportSearchInput = (value) => {
    setReportSearch(value);
    const normalized = value.trim().toLowerCase();
    const exactMatch = REPORT_OPTIONS.find(
      (option) => option.label.toLowerCase() === normalized
    );
    if (exactMatch) {
      handleReportChange(exactMatch.value, exactMatch.label);
    } else {
      setReportType("");
      setReportData([]);
    }
  };

  const handleFromCustomerSearchInput = (value) => {
    setFromCustomerSearch(value);
    const normalized = value.trim().toLowerCase();
    if (!normalized || normalized === "all customers") {
      setSelectedFromCustomer("");
      return;
    }

    const exactMatch = customers.find((customer) => {
      const name = String(customer.customer_name || "").trim().toLowerCase();
      const code = String(customer.customer_code || "").trim().toLowerCase();
      const label = code ? `${name} (${code})` : name;
      return name === normalized || label === normalized;
    });
    setSelectedFromCustomer(exactMatch ? String(exactMatch.customer_id) : "");
  };

  const handleToCustomerSearchInput = (value) => {
    setToCustomerSearch(value);
    const normalized = value.trim().toLowerCase();
    if (!normalized || normalized === "all customers") {
      setSelectedToCustomer("");
      return;
    }

    const exactMatch = customers.find((customer) => {
      const name = String(customer.customer_name || "").trim().toLowerCase();
      const code = String(customer.customer_code || "").trim().toLowerCase();
      const label = code ? `${name} (${code})` : name;
      return name === normalized || label === normalized;
    });
    setSelectedToCustomer(exactMatch ? String(exactMatch.customer_id) : "");
  };

  const handleCategorySearchInput = (value) => {
    setCategorySearch(value);
    const normalized = value.trim().toLowerCase();
    if (!normalized || normalized === "all categories") {
      setSelectedCategory("");
      return;
    }

    const exactMatch = categories.find(
      (category) =>
        String(category.category_name || "").trim().toLowerCase() === normalized
    );
    setSelectedCategory(exactMatch ? String(exactMatch.category_id) : "");
  };

  const handleEmployeeSearchInput = (value) => {
    setEmployeeSearch(value);
    const normalized = value.trim().toLowerCase();
    if (!normalized || normalized === "all employees") {
      setSelectedEmployee("");
      return;
    }

    const exactMatch = employees.find(
      (emp) =>
        String(emp.employee_name || "").trim().toLowerCase() === normalized
    );
    setSelectedEmployee(exactMatch ? String(exactMatch.employee_id) : "");
  };

  // ==============================
  // FORMAT CURRENCY
  // ==============================

  const overallGrandTotal = useMemo(() => {
    return reportData.reduce((sum, item) => {
      const value =
        reportType === "billing" || reportType === "payment_details"
          ? item.grand_total
          : reportType === "salaries"
            ? item.sub_total
            : item.net_amount;
      return sum + Number(value || 0);
    }, 0);
  }, [reportData, reportType]);
  const totalPending = useMemo(() => {
    if (reportType !== "payment_details") return 0;
    return reportData.reduce((sum, item) => sum + Number(item.pending_amount || 0), 0);
  }, [reportData, reportType]);

  const paymentDetailRows = useMemo(
    () => (reportType === "payment_details" ? buildPaymentDetailRows(reportData) : []),
    [reportData, reportType]
  );
  const formatAmount = (value) => {
    return Number(value || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // ==============================
  // FORMAT DATE
  // ==============================

  const formatDate = (value) => formatDateDMY(value);

  // ==============================
  // PRINT REPORT
  // ==============================

  const handlePrint = () => {
    if (!reportData || reportData.length === 0) {
      alert("Please search and load report data before printing.");
      return;
    }

    navigate(`/receipt/${reportType || "report"}?type=report`, {
      state: {
        reportType,
        reportData,
        overallGrandTotal,
        totalPending,
        fromDate,
        toDate,
        paymentStatus,
      },
    });
  };


  return (
    <div className="reports-page">

      <h2>Reports</h2>

      {/* REPORT FILTER CARD */}

      <div className="reports-card">

        <div className="report-top-filters">

          <SearchableSelect
            id="report-type-search"
            label="Select Report"
            placeholder="Search report..."
            searchText={reportSearch}
            selectedValue={reportType}
            options={REPORT_OPTIONS}
            onSearchChange={handleReportSearchInput}
            onSelect={(option) => handleReportChange(option.value, option.label)}
            emptyMessage="No matching report found."
            className="report-type-field"
          />

          {reportType === "billing" && (
            <div className="report-status-field">
              <label htmlFor="payment-status-select">Payment Status</label>
              <select
                id="payment-status-select"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
              >
                <option value="">Select All</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
              </select>
            </div>
          )}

          {reportType === "payment_details" && (
            <div className="report-status-field">
              <label htmlFor="payment-details-status-select">Payment Status</label>
              <select id="payment-details-status-select" value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}>
                <option value="">Select All</option>
                <option value="paid">Paid</option>
                <option value="partial">Partial</option>
                <option value="pending">Pending</option>
              </select>
            </div>
          )}

        </div>

        {reportType === "payment_details" && (
          <SearchableSelect
            id="payment-details-customer-search"
            label="Customer Name"
            placeholder="Type to search customer..."
            searchText={fromCustomerSearch}
            selectedValue={selectedFromCustomer}
            options={customerOptions}
            onSearchChange={handleFromCustomerSearchInput}
            onSelect={(option) => {
              setSelectedFromCustomer(option.value);
              setFromCustomerSearch(option.value ? option.label : "");
            }}
            disabled={dropdownLoading}
            emptyMessage="No matching customer found."
            className="report-single-filter"
          />
        )}

        {/* BILLING FROM (CUSTOMER) & TO (COMPANY) SEARCHABLE INPUTS */}

        {reportType === "billing" && (
          <div className="report-customer-filters">
            <SearchableSelect
              id="billing-from-customer-search"
              label="From (Customer Name)"
              placeholder="Type to search customer..."
              searchText={fromCustomerSearch}
              selectedValue={selectedFromCustomer}
              options={customerOptions}
              onSearchChange={handleFromCustomerSearchInput}
              onSelect={(option) => {
                setSelectedFromCustomer(option.value);
                setFromCustomerSearch(option.value ? option.label : "");
              }}
              disabled={dropdownLoading}
              emptyMessage="No matching customer found."
              className="report-pair-filter"
            />

            <SearchableSelect
              id="billing-to-customer-search"
              label="To (Customer Name)"
              placeholder="Type to search customer..."
              searchText={toCustomerSearch}
              selectedValue={selectedToCustomer}
              options={customerOptions}
              onSearchChange={handleToCustomerSearchInput}
              onSelect={(option) => {
                setSelectedToCustomer(option.value);
                setToCustomerSearch(option.value ? option.label : "");
              }}
              disabled={dropdownLoading}
              emptyMessage="No matching customer found."
              className="report-pair-filter"
            />
          </div>
        )}

        {/* EXPENSE CATEGORY SEARCHABLE INPUT */}

        {reportType === "expenses" && (
          <SearchableSelect
            id="expense-category-search"
            label="Expense Category"
            placeholder="Type to search expense category..."
            searchText={categorySearch}
            selectedValue={selectedCategory}
            options={categoryOptions}
            onSearchChange={handleCategorySearchInput}
            onSelect={(option) => {
              setSelectedCategory(option.value);
              setCategorySearch(option.value ? option.label : "");
            }}
            disabled={dropdownLoading}
            emptyMessage="No matching expense category found."
            className="report-single-filter"
          />
        )}

        {/* SALARY EMPLOYEE SEARCHABLE INPUT */}

        {reportType === "salaries" && (
          <SearchableSelect
            id="salary-employee-search"
            label="Employee Name"
            placeholder="Type to search employee..."
            searchText={employeeSearch}
            selectedValue={selectedEmployee}
            options={employeeOptions}
            onSearchChange={handleEmployeeSearchInput}
            onSelect={(option) => {
              setSelectedEmployee(option.value);
              setEmployeeSearch(option.value ? option.label : "");
            }}
            disabled={dropdownLoading}
            emptyMessage="No matching employee found."
            className="report-single-filter"
          />
        )}

        {/* DATE FILTERS */}

        <div className="report-filters">

          <div>
            <label>From Date</label>

            <input
              type="date"
              value={fromDate}
              onChange={(e) =>
                setFromDate(e.target.value)
              }
            />
          </div>

          <div>
            <label>To Date</label>

            <input
              type="date"
              value={toDate}
              onChange={(e) =>
                setToDate(e.target.value)
              }
            />
          </div>

        </div>

        {/* ACTION BUTTONS */}

        <div className="report-actions">

          <button
            onClick={handleSearch}
            disabled={loading || dropdownLoading}
          >
            {loading ? "Searching..." : "Search"}
          </button>

          <button
            onClick={handlePrint}
            disabled={!reportData.length || loading}
          >
            Print
          </button>

        </div>

      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <p className="report-error">
          {error}
        </p>
      )}

      {/* REPORT RESULTS */}

      <div className="report-results">

        <h3>
          {reportType === "billing"
            ? "Billing Report"
            : reportType === "payment_details" ? "Payment Bill Details Report"
              : reportType === "salaries"
                ? "Salary Report"
                : "General Expenses Report"}
        </h3>

        <p>
          Records found: {reportData.length}
        </p>

        {loading ? (
          <p>Loading report...</p>
        ) : reportData.length === 0 ? (
          <p>No records found. Select filters and click Search.</p>
        ) : reportType === "payment_details" ? (
          <div className="report-table-wrapper">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Date</th><th>Bill Number</th><th>Customer</th>
                  <th>Grand Total</th><th>Pending Amount</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                {paymentDetailRows.map((row) =>
                  row.type === "note" ? (
                    <tr key={row.key} className="report-note-row">
                      <td colSpan={6}><strong>Note :</strong> {row.note}</td>
                    </tr>
                  ) : (
                    <tr key={row.key}>
                      <td>{formatDate(row.bill.bill_date)}</td>
                      <td>{row.bill.bill_number || "-"}</td>
                      <td>{row.bill.customer_name || "-"}</td>
                      <td>{formatAmount(row.bill.grand_total)}</td>
                      <td>{formatAmount(row.bill.pending_amount)}</td>
                      <td>{row.bill.payment_status || "Pending"}</td>
                    </tr>
                  )
                )}
              </tbody>
              <tfoot>
                <tr className="report-total-row">
                  <td colSpan={3} className="report-total-label">Total</td>
                  <td className="report-total-value">{formatAmount(overallGrandTotal)}</td>
                  <td className="report-total-value">{formatAmount(totalPending)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="report-table-wrapper">

            <table className="report-table">

              <thead>

                {reportType === "billing" ? (

                  <tr>
                    <th>Bill Number</th>
                    <th>Date</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Subtotal</th>
                    <th>Local / Loading Charges</th>
                    <th>Discount</th>
                    <th>Grand Total</th>
                    <th>Payment Status</th>
                    {/* <th className="no-print">Action</th> */}
                  </tr>

                ) : reportType === "salaries" ? (

                  <tr>
                    <th>Date</th>
                    <th>Employee</th>
                    <th>Salary Type</th>
                    <th>Advance</th>
                    <th>Place</th>
                    <th>Wages</th>
                    <th>Over Time</th>
                    <th>Salary</th>
                    <th>Sub Total</th>
                    <th className="no-print">Action</th>
                  </tr>

                ) : (

                  <tr>
                    <th>Voucher Number</th>
                    <th>Date</th>
                    <th>Expense Name</th>
                    <th>Category</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>TDS</th>
                    <th>Net Amount</th>
                    {/* <th className="no-print">Action</th> */}
                  </tr>

                )}

              </thead>

              <tbody>

                {reportData.map((item, index) => (

                  reportType === "billing" ? (

                    <tr key={item.bill_id || item.id || index}>

                      <td>
                        {item.bill_number || "-"}
                      </td>

                      <td>
                        {formatDate(
                          item.bill_date || item.created_at
                        )}
                      </td>

                      <td>
                        {getBillFrom(item)}
                      </td>

                      <td>
                        {getBillTo(item)}
                      </td>

                      <td>
                        {formatAmount(item.sub_total ?? item.subtotal)}
                      </td>

                      <td>
                        {formatAmount(item.local_loading_charges)}
                      </td>

                      <td>
                        {formatAmount(item.discount)}
                      </td>

                      <td>
                        {formatAmount(item.grand_total)}
                      </td>

                      <td>
                        {item.payment_status || "Pending"}
                      </td>

                      {/* <td className="no-print">
                        {(item.bill_id || item.id) && (
                          <button
                            type="button"
                            className="report-row-print-btn"
                            onClick={() => navigate(`/receipt/${item.bill_id || item.id}`)}
                          >
                            Print
                          </button>
                        )}
                      </td> */}

                    </tr>

                  ) : reportType === "salaries" ? (

                    <tr key={item.salary_id || index}>

                      <td>
                        {formatDate(item.salary_date)}
                      </td>

                      <td>
                        {item.employee_name || "-"}
                      </td>

                      <td>
                        {item.salary_type || "-"}
                      </td>

                      <td>
                        {formatAmount(item.advance_amount)}
                      </td>

                      <td>
                        {item.place || "-"}
                      </td>

                      <td>
                        {formatAmount(item.wages)}
                      </td>

                      <td>
                        {formatAmount(item.over_time)}
                      </td>

                      <td>
                        {formatAmount(item.salary)}
                      </td>

                      <td>
                        {formatAmount(item.sub_total)}
                      </td>

                      <td className="no-print">
                        {item.salary_id && (
                          <button
                            type="button"
                            className="report-row-print-btn"
                            onClick={() =>
                              navigate(`/receipt/${item.salary_id}?type=salary`, {
                                state: { salary: item },
                              })
                            }
                          >
                            Print
                          </button>
                        )}
                      </td>

                    </tr>

                  ) : (

                    <tr key={item.expense_id || index}>

                      <td>
                        {item.voucher_no || "-"}
                      </td>

                      <td>
                        {formatDate(item.expense_date)}
                      </td>

                      <td>
                        {item.expense_name || "-"}
                      </td>

                      <td>
                        {item.category?.category_name || "-"}
                      </td>

                      <td>
                        {item.expense_type || "-"}
                      </td>

                      <td>
                        {formatAmount(item.amount)}
                      </td>

                      <td>
                        {formatAmount(item.tds_amount)}
                      </td>

                      <td>
                        {formatAmount(item.net_amount)}
                      </td>

                      {/* <td className="no-print">
                        {item.expense_id && (
                          <button
                            type="button"
                            className="report-row-print-btn"
                            onClick={() =>
                              navigate(`/receipt/${item.expense_id}?type=expense`, {
                                state: { expense: item },
                              })
                            }
                          >
                            Print
                          </button>
                        )}
                      </td> */}

                    </tr>

                  )

                ))}

              </tbody>

              <tfoot>
                {reportType === "billing" ? (
                  <tr className="report-total-row">
                    <td colSpan={7} className="report-total-label">
                      Overall Grand Total
                    </td>
                    <td className="report-total-value">
                      {formatAmount(overallGrandTotal)}
                    </td>
                    <td></td>
                    <td className="no-print"></td>
                  </tr>
                ) : reportType === "salaries" ? (
                  <tr className="report-total-row">
                    <td colSpan={8} className="report-total-label">
                      Overall Sub Total
                    </td>
                    <td className="report-total-value">
                      {formatAmount(overallGrandTotal)}
                    </td>
                    <td className="no-print"></td>
                  </tr>
                ) : (
                  <tr className="report-total-row">
                    <td colSpan={7} className="report-total-label">
                      Overall Net Amount
                    </td>
                    <td className="report-total-value">
                      {formatAmount(overallGrandTotal)}
                    </td>
                    <td className="no-print"></td>
                  </tr>
                )}
              </tfoot>

            </table>

          </div>

        )}

      </div>

    </div>
  );
}

export default Reports;
