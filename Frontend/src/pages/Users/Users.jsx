import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import { useFeedback } from "../../components/Feedback";
import "./Users.css";

function Users() {
  const navigate = useNavigate();
  const { toast } = useFeedback();

  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const loadEmployees = async () => {
    try {
      setLoading(true);
      const response = await api("/api/employees");
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to load employees");
      }

      setEmployees(Array.isArray(data.employees) ? data.employees : []);
    } catch (error) {
      toast.error(error.message || "Error loading employees");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  const handleDeleteEmployee = async (employeeId, employeeName) => {
    if (!window.confirm(`Delete employee "${employeeName}"?`)) return;

    try {
      const response = await api(`/api/employees/${employeeId}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to delete employee");
      }

      toast.success("Employee deleted");
      setEmployees((prev) => prev.filter((emp) => emp.employee_id !== employeeId));
    } catch (error) {
      toast.error(error.message || "Error deleting employee");
    }
  };

  const filteredEmployees = employees.filter((emp) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(emp.employee_name || "").toLowerCase().includes(q) ||
      String(emp.mobile_number || "").toLowerCase().includes(q) ||
      String(emp.role_name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="users-page">
      <div className="users-header">
        <div>
          <div className="users-breadcrumb">
            Employees <span>›</span> Employee List
          </div>
          <h1>Employees</h1>
        </div>

        <button
          type="button"
          className="users-primary-btn"
          onClick={() => navigate("/users/add")}
        >
          + Add Employee
        </button>
      </div>

      <div className="users-search-card">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by employee name, mobile number, or role..."
        />
      </div>

      <div className="users-table-card">
        <table className="users-table">
          <thead>
            <tr>
              <th>S.No</th>
              <th>Title</th>
              <th>Employee Name</th>
              <th>Date of Birth</th>
              <th>Mobile Number</th>
              <th>Blood Group</th>
              <th>Licence</th>
              <th>ID Proof</th>
              <th>Role</th>
              <th>Salary</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={11} className="users-empty">
                  Loading employees...
                </td>
              </tr>
            ) : filteredEmployees.length === 0 ? (
              <tr>
                <td colSpan={11} className="users-empty">
                  No employees found.
                </td>
              </tr>
            ) : (
              filteredEmployees.map((emp, index) => (
                <tr key={emp.employee_id}>
                  <td>{index + 1}</td>
                  <td>{emp.title || "-"}</td>
                  <td>{emp.employee_name}</td>
                  <td>{emp.date_of_birth || "-"}</td>
                  <td>{emp.mobile_number || "-"}</td>
                  <td>{emp.blood_group || "-"}</td>
                  <td>{emp.licence || "-"}</td>
                  <td>{emp.id_proof || "-"}</td>
                  <td>
                    <span className="users-role-badge">
                      {emp.role_name || "-"}
                    </span>
                  </td>
                  <td>₹ {Number(emp.salary || 0).toLocaleString("en-IN")}</td>
                  <td>
                    <div className="users-action-group">
                      <button
                        type="button"
                        className="users-edit-btn"
                        onClick={() =>
                          navigate(`/users/edit/${emp.employee_id}`, {
                            state: { employee: emp },
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="users-delete-btn"
                        onClick={() =>
                          handleDeleteEmployee(emp.employee_id, emp.employee_name)
                        }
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

export default Users;
