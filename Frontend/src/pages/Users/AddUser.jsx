import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useFeedback } from "../../components/Feedback";
import "./Users.css";

function AddUser() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const { toast } = useFeedback();

  const [roles, setRoles] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: "Mr",
    employee_name: "",
    date_of_birth: "",
    mobile_number: "",
    blood_group: "",
    licence: "",
    id_proof: "",
    role_name: "",
    salary: "",
    password: "",
    confirmPassword: "",
  });

  useEffect(() => {
    api("/api/roles")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.roles)) {
          setRoles(data.roles);
        }
      })
      .catch((err) => console.error("Error loading roles:", err));
  }, []);

  useEffect(() => {
    if (!isEditMode) return;

    const applyEmployee = (emp) => {
      setForm({
        title: emp.title || "Mr",
        employee_name: emp.employee_name || "",
        date_of_birth: emp.date_of_birth ? String(emp.date_of_birth).slice(0, 10) : "",
        mobile_number: emp.mobile_number || "",
        blood_group: emp.blood_group || "",
        licence: emp.licence || "",
        id_proof: emp.id_proof || "",
        role_name: emp.role_name || "",
        salary: emp.salary !== undefined && emp.salary !== null ? String(emp.salary) : "",
        password: "",
        confirmPassword: "",
      });
    };

    if (location.state?.employee) {
      applyEmployee(location.state.employee);
      return;
    }

    api(`/api/employees/${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.employee) {
          applyEmployee(data.employee);
        } else {
          toast.error(data.error || "Employee not found.");
          navigate("/users");
        }
      })
      .catch(() => {
        toast.error("Error loading employee details.");
        navigate("/users");
      });
  }, [id, isEditMode, location.state, navigate, toast]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedName = form.employee_name.trim();
    if (!trimmedName) {
      toast.warning("Please enter employee name.");
      return;
    }

    if ((form.password || form.confirmPassword) && form.password !== form.confirmPassword) {
      toast.warning("Password and Confirm Password do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await api(
        isEditMode ? `/api/employees/${id}` : "/api/employees",
        {
          method: isEditMode ? "PUT" : "POST",
          body: JSON.stringify({
            title: form.title,
            employee_name: trimmedName,
            date_of_birth: form.date_of_birth || null,
            mobile_number: form.mobile_number.trim(),
            blood_group: form.blood_group.trim(),
            licence: form.licence.trim(),
            id_proof: form.id_proof.trim(),
            role_name: form.role_name.trim(),
            salary: Number(form.salary || 0),
            password: form.password || "",
            confirmPassword: form.confirmPassword || "",
          }),
        }
      );

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(
          data.error ||
            (isEditMode ? "Failed to update employee" : "Failed to create employee")
        );
      }

      toast.success(
        isEditMode ? "Employee updated successfully" : "Employee created successfully"
      );
      navigate("/users");
    } catch (error) {
      toast.error(
        error.message ||
          (isEditMode ? "Error updating employee" : "Error creating employee")
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="users-page">
      <div className="users-header">
        <div>
          <div className="users-breadcrumb">
            Employees <span>›</span> {isEditMode ? "Edit Employee" : "Add Employee"}
          </div>
          <h1>{isEditMode ? "Edit Employee" : "Add Employee"}</h1>
        </div>

        <button
          type="button"
          className="users-secondary-btn"
          onClick={() => navigate("/users")}
        >
          ← Back
        </button>
      </div>

      <form className="users-form-card" onSubmit={handleSubmit}>
        <h3>Employee Details</h3>
        <div className="users-form-grid">
          <div className="users-field">
            <label htmlFor="emp-title">Title</label>
            <select
              id="emp-title"
              name="title"
              value={form.title}
              onChange={handleChange}
            >
              <option value="Mr">Mr</option>
              <option value="Ms">Ms</option>
            </select>
          </div>

          <div className="users-field">
            <label htmlFor="emp-name">
              Employee Name <span className="users-required">*</span>
            </label>
            <input
              id="emp-name"
              type="text"
              name="employee_name"
              value={form.employee_name}
              onChange={handleChange}
              placeholder="Enter employee name"
              required
            />
          </div>

          <div className="users-field">
            <label htmlFor="emp-dob">Date of Birth</label>
            <input
              id="emp-dob"
              type="date"
              name="date_of_birth"
              value={form.date_of_birth}
              onChange={handleChange}
            />
          </div>

          <div className="users-field">
            <label htmlFor="emp-mobile">Mobile Number</label>
            <input
              id="emp-mobile"
              type="text"
              name="mobile_number"
              value={form.mobile_number}
              onChange={handleChange}
              placeholder="Enter mobile number"
            />
          </div>

          <div className="users-field">
            <label htmlFor="emp-blood">Blood Group</label>
            <input
              id="emp-blood"
              type="text"
              name="blood_group"
              value={form.blood_group}
              onChange={handleChange}
              placeholder="e.g. O-"
            />
          </div>

          <div className="users-field">
            <label htmlFor="emp-licence">Licence</label>
            <input
              id="emp-licence"
              type="text"
              name="licence"
              value={form.licence}
              onChange={handleChange}
              placeholder="Enter licence number"
            />
          </div>

          <div className="users-field">
            <label htmlFor="emp-idproof">ID Proof</label>
            <input
              id="emp-idproof"
              type="text"
              name="id_proof"
              value={form.id_proof}
              onChange={handleChange}
              placeholder="Enter ID proof"
            />
          </div>

          <div className="users-field">
            <label htmlFor="emp-role">Role</label>
            <input
              id="emp-role"
              type="text"
              name="role_name"
              list="emp-role-options"
              value={form.role_name}
              onChange={handleChange}
              placeholder="Enter or select role"
            />
            <datalist id="emp-role-options">
              {roles.map((role) => (
                <option
                  key={role.role_id || role.id}
                  value={role.role_name || role.name}
                />
              ))}
            </datalist>
          </div>

          <div className="users-field">
            <label htmlFor="emp-salary">Salary</label>
            <input
              id="emp-salary"
              type="number"
              min="0"
              step="0.01"
              name="salary"
              value={form.salary}
              onChange={handleChange}
              placeholder="Enter salary"
            />
          </div>

          <div className="users-field">
            <label htmlFor="emp-password">Password</label>
            <input
              id="emp-password"
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Optional"
            />
          </div>

          <div className="users-field">
            <label htmlFor="emp-confirm-password">Confirm Password</label>
            <input
              id="emp-confirm-password"
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="Optional"
            />
          </div>
        </div>

        <div className="users-form-actions">
          <button
            type="button"
            className="users-secondary-btn"
            onClick={() => navigate("/users")}
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="users-primary-btn"
            disabled={submitting}
          >
            {submitting
              ? "Saving..."
              : isEditMode
                ? "Update Employee"
                : "Save Employee"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AddUser;
