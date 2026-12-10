import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { clearSession } from "../../api/client";
import "./Sidebar.css";

function Sidebar() {

  const [systemOpen, setSystemOpen] = useState(true);

  const navigate = useNavigate();

  const handleLogout = () => {
    clearSession();
    navigate("/login");
  };

  return (
    <aside className="sidebar">

      <div className="sidebar-logo">
        BILLING
      </div>

      <nav>

        <NavLink
          to="/dashboard"
          className="menu-item"
        >
          Dashboard
        </NavLink>

        <div>

          <button
            className="system-menu"
            onClick={() => setSystemOpen(!systemOpen)}
          >
            <span>System Settings</span>

            <span>
              {systemOpen ? "▲" : "▼"}
            </span>
          </button>

          {systemOpen && (

            <div className="submenu">

              <NavLink to="/organization">
                Organization
              </NavLink>

              <NavLink to="/print-setup">
                Company
              </NavLink>

              <NavLink to="/roles">
                Roles
              </NavLink>

              <NavLink to="/metadata">
                Meta Data
              </NavLink>

              {/* <NavLink to="/referencenumber">
                Reference Number
              </NavLink> */}

            </div>

          )}

        </div>

        <NavLink to="/users" className="menu-item">
          Users
        </NavLink>

        <NavLink to="/products" className="menu-item">
          Products / Billing Services
        </NavLink>
        
        <NavLink to="/billing" className="menu-item">
          Billing
        </NavLink>
        
        <NavLink to="/customers" className="menu-item">
          Customers
        </NavLink>
        
        <NavLink to="/reports" className="menu-item">
          Reports
        </NavLink>

        <NavLink to="/generalexpences" className="menu-item">
          General Expences
        </NavLink>

        <NavLink to="/user-salary" className="menu-item">
          User Salary
        </NavLink>

        <NavLink
          to="/settings"
          className="menu-item"
        >
          Settings
        </NavLink>

      </nav>

      <button
        className="logout-button"
        onClick={handleLogout}
      >
        Logout
      </button>

    </aside>
  );
}

export default Sidebar;