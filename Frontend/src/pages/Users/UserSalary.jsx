import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../api/client";
import { useFeedback } from "../../components/Feedback";
import "./Users.css";

function UserSalary() {
  const { toast } = useFeedback();

  const [employees, setEmployees] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingSalaryId, setEditingSalaryId] = useState(null);
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);
  const employeeDropdownRef = useRef(null);

  const [form, setForm] = useState({
    salary_date: new Date().toISOString().slice(0, 10),
    employee_id: "",
    employee_name: "",
    salary_type: "Month wise",
    advance_amount: "0",
    place: "",
    wages: "0",
    over_time: "0",
    salary: "0",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [employeesRes, salariesRes] = await Promise.all([
        api("/api/employees"),
        api("/api/user-salaries"),
      ]);

      const [employeesData, salariesData] = await Promise.all([
        employeesRes.json(),
        salariesRes.json(),
      ]);

      if (employeesRes.ok && employeesData.success) {
        setEmployees(Array.isArray(employeesData.employees) ? employeesData.employees : []);
      }
      if (salariesRes.ok && salariesData.success) {
        setSalaries(Array.isArray(salariesData.salaries) ? salariesData.salaries : []);
      }
    } catch (error) {
      toast.error(error.message || "Error loading salary data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        employeeDropdownRef.current &&
        !employeeDropdownRef.current.contains(event.target)
      ) {
        setShowEmployeeDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  const filteredEmployees = useMemo(() => {
    const query = form.employee_name.trim().toLowerCase();
    if (!query) return employees;

    return employees.filter((emp) => {
      const name = String(emp.employee_name || "").toLowerCase();
      const mobile = String(emp.mobile_number || "").toLowerCase();
      const role = String(emp.role_name || "").toLowerCase();
      return name.includes(query) || mobile.includes(query) || role.includes(query);
    });
  }, [employees, form.employee_name]);

  const handleEmployeeNameChange = (e) => {
    const typedName = e.target.value;
    setShowEmployeeDropdown(true);
    const matchedEmp = employees.find(
      (emp) =>
        String(emp.employee_name || "").trim().toLowerCase() ===
        typedName.trim().toLowerCase()
    );
    setForm((prev) => ({
      ...prev,
      employee_name: typedName,
      employee_id: matchedEmp ? String(matchedEmp.employee_id) : "",
      salary: matchedEmp ? String(Number(matchedEmp.salary || 0)) : "0",
    }));
  };

  const handleSelectEmployee = (emp) => {
    setForm((prev) => ({
      ...prev,
      employee_id: String(emp.employee_id),
      employee_name: emp.employee_name,
      salary: String(Number(emp.salary || 0)),
    }));
    setShowEmployeeDropdown(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const salaryVal = Math.max(0, Number(form.salary) || 0);
  const advanceVal = Math.max(0, Number(form.advance_amount) || 0);
  const wagesVal = Math.max(0, Number(form.wages) || 0);
  const overTimeVal = Math.max(0, Number(form.over_time) || 0);
  const subTotal = Number((salaryVal - advanceVal + wagesVal + overTimeVal).toFixed(2));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmployeeName = form.employee_name.trim();
    if (!trimmedEmployeeName || (!form.employee_id && !editingSalaryId)) {
      toast.warning("Please search and select an existing employee.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await api(
        editingSalaryId
          ? `/api/user-salaries/${editingSalaryId}`
          : "/api/user-salaries",
        {
          method: editingSalaryId ? "PUT" : "POST",
          body: JSON.stringify({
            salary_date: form.salary_date,
            employee_id: form.employee_id ? Number(form.employee_id) : null,
            employee_name: trimmedEmployeeName,
            salary_type: form.salary_type,
            advance_amount: advanceVal,
            place: form.place.trim(),
            wages: wagesVal,
            over_time: overTimeVal,
            salary: salaryVal,
          }),
        }
      );

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(
          data.error ||
            (editingSalaryId ? "Failed to update salary" : "Failed to save salary")
        );
      }

      toast.success(
        editingSalaryId
          ? "Salary details updated successfully"
          : "Salary details saved successfully"
      );
      setEditingSalaryId(null);
      setForm((prev) => ({
        ...prev,
        salary_date: new Date().toISOString().slice(0, 10),
        employee_id: "",
        employee_name: "",
        salary_type: "Month wise",
        advance_amount: "0",
        place: "",
        wages: "0",
        over_time: "0",
        salary: "0",
      }));
      await loadData();
    } catch (error) {
      toast.error(
        error.message ||
          (editingSalaryId
            ? "Error updating salary details"
            : "Error saving salary details")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSalary = (row) => {
    const matchedEmp = employees.find(
      (emp) =>
        String(emp.employee_id) === String(row.employee_id) ||
        String(emp.employee_name || "").trim().toLowerCase() ===
          String(row.employee_name || "").trim().toLowerCase()
    );

    setEditingSalaryId(row.salary_id);
    setForm({
      salary_date: row.salary_date ? String(row.salary_date).slice(0, 10) : new Date().toISOString().slice(0, 10),
      employee_id: matchedEmp ? String(matchedEmp.employee_id) : row.employee_id ? String(row.employee_id) : "",
      employee_name: row.employee_name || "",
      salary_type: row.salary_type || "Month wise",
      advance_amount: String(row.advance_amount ?? 0),
      place: row.place || "",
      wages: String(row.wages ?? 0),
      over_time: String(row.over_time ?? 0),
      salary: String(row.salary ?? 0),
    });
    setShowEmployeeDropdown(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingSalaryId(null);
    setForm({
      salary_date: new Date().toISOString().slice(0, 10),
      employee_id: "",
      employee_name: "",
      salary_type: "Month wise",
      advance_amount: "0",
      place: "",
      wages: "0",
      over_time: "0",
      salary: "0",
    });
  };

  const handleDelete = async (salaryId) => {
    if (!window.confirm("Delete this salary entry?")) return;

    try {
      const response = await api(`/api/user-salaries/${salaryId}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to delete salary entry");
      }

      toast.success("Salary entry deleted");
      setSalaries((prev) => prev.filter((row) => row.salary_id !== salaryId));
    } catch (error) {
      toast.error(error.message || "Error deleting salary entry");
    }
  };

  return (
    <div className="users-page">
      <div className="users-header">
        <div>
          <div className="users-breadcrumb">
            User Salary <span>›</span> Salary Details
          </div>
          <h1>User Salary</h1>
        </div>
      </div>

      <form className="users-form-card" onSubmit={handleSubmit}>
        <h3>Salary Details</h3>
        <div className="users-form-grid">
          <div className="users-field">
            <label htmlFor="salary-date">
              Date <span className="users-required">*</span>
            </label>
            <input
              id="salary-date"
              type="date"
              name="salary_date"
              value={form.salary_date}
              onChange={handleChange}
              required
            />
          </div>

          <div className="users-field users-searchable-field" ref={employeeDropdownRef}>
            <label htmlFor="salary-employee">
              Employee Name <span className="users-required">*</span>
            </label>
            <input
              id="salary-employee"
              type="text"
              name="employee_name"
              value={form.employee_name}
              onFocus={() => setShowEmployeeDropdown(true)}
              onChange={handleEmployeeNameChange}
              onKeyDown={(e) => {
                if (e.key === "Escape") setShowEmployeeDropdown(false);
              }}
              placeholder="Search and select employee..."
              autoComplete="off"
              required
            />
            {showEmployeeDropdown && (
              <ul className="users-search-dropdown" role="listbox">
                {filteredEmployees.length > 0 ? (
                  filteredEmployees.map((emp) => (
                    <li
                      key={emp.employee_id}
                      role="option"
                      aria-selected={String(form.employee_id) === String(emp.employee_id)}
                      className={
                        String(form.employee_id) === String(emp.employee_id)
                          ? "selected"
                          : ""
                      }
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectEmployee(emp);
                      }}
                    >
                      <span>{emp.employee_name}</span>
                      <small>
                        {[emp.role_name, emp.mobile_number].filter(Boolean).join(" • ") ||
                          `₹ ${Number(emp.salary || 0).toLocaleString("en-IN")}`}
                      </small>
                    </li>
                  ))
                ) : (
                  <li className="users-search-empty">No matching employee found.</li>
                )}
              </ul>
            )}
          </div>

          <div className="users-field">
            <label htmlFor="salary-type">Salary Type</label>
            <select
              id="salary-type"
              name="salary_type"
              value={form.salary_type}
              onChange={handleChange}
            >
              <option value="Month wise">Month wise</option>
              <option value="Day wise">Day wise</option>
            </select>
          </div>

          <div className="users-field">
            <label htmlFor="salary-advance">Advance Amount</label>
            <input
              id="salary-advance"
              type="number"
              min="0"
              step="0.01"
              name="advance_amount"
              value={form.advance_amount}
              onChange={handleChange}
            />
          </div>

          <div className="users-field">
            <label htmlFor="salary-place">Place</label>
            <input
              id="salary-place"
              type="text"
              name="place"
              value={form.place}
              onChange={handleChange}
              placeholder="Enter place"
            />
          </div>

          <div className="users-field">
            <label htmlFor="salary-wages">Wages (in Rs.)</label>
            <input
              id="salary-wages"
              type="number"
              min="0"
              step="0.01"
              name="wages"
              value={form.wages}
              onChange={handleChange}
            />
          </div>

          <div className="users-field">
            <label htmlFor="salary-overtime">Over Time</label>
            <input
              id="salary-overtime"
              type="number"
              min="0"
              step="0.01"
              name="over_time"
              value={form.over_time}
              onChange={handleChange}
            />
          </div>

          <div className="users-field">
            <label htmlFor="salary-base">Salary</label>
            <input
              id="salary-base"
              type="number"
              min="0"
              step="0.01"
              name="salary"
              value={form.salary}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="users-salary-footer">
          <div className="users-subtotal-box">
            <span>Sub Total:</span>
            <strong>₹ {subTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
          </div>

          <div className="users-action-group">
            {editingSalaryId && (
              <button
                type="button"
                className="users-secondary-btn"
                onClick={handleCancelEdit}
                disabled={submitting}
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              className="users-primary-btn"
              disabled={submitting}
            >
              {submitting
                ? "Saving..."
                : editingSalaryId
                  ? "Update Salary"
                  : "Save Salary"}
            </button>
          </div>
        </div>
      </form>

      <div className="users-table-card">
        <table className="users-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Employee</th>
              <th>Salary Type</th>
              <th>Advance</th>
              <th>Place</th>
              <th>Wages (in Rs.)</th>
              <th>Over Time</th>
              <th>Salary</th>
              <th>Sub Total</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={10} className="users-empty">
                  Loading salary records...
                </td>
              </tr>
            ) : salaries.length === 0 ? (
              <tr>
                <td colSpan={10} className="users-empty">
                  No salary records found.
                </td>
              </tr>
            ) : (
              salaries.map((row) => (
                <tr key={row.salary_id}>
                  <td>{row.salary_date || "-"}</td>
                  <td>{row.employee_name || "-"}</td>
                  <td>{row.salary_type || "-"}</td>
                  <td>₹ {Number(row.advance_amount || 0).toLocaleString("en-IN")}</td>
                  <td>{row.place || "-"}</td>
                  <td>₹ {Number(row.wages || 0).toLocaleString("en-IN")}</td>
                  <td>₹ {Number(row.over_time || 0).toLocaleString("en-IN")}</td>
                  <td>₹ {Number(row.salary || 0).toLocaleString("en-IN")}</td>
                  <td>
                    <strong>₹ {Number(row.sub_total || 0).toLocaleString("en-IN")}</strong>
                  </td>
                  <td>
                    <div className="users-action-group">
                      <button
                        type="button"
                        className="users-edit-btn"
                        onClick={() => handleEditSalary(row)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="users-delete-btn"
                        onClick={() => handleDelete(row.salary_id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default UserSalary;
