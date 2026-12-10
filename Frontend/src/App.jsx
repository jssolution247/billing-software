import { useState } from "react";
import {BrowserRouter,Routes,Route,Navigate,} from "react-router-dom";
import { FeedbackProvider } from "./components/Feedback";

import Login from "./pages/Login/Login";
import Dashboard from "./pages/Dashboard/Dashboard";
import Organization from "./pages/Organization/Organization";
import ManageOrganization from "./pages/Organization/ManageOrganization";
import Company from "./pages/Company/Company";
import Roles from "./pages/Roles/Roles";
import ManageRole from "./pages/Roles/ManageRole";
import MetaData from "./pages/MetaData/MetaData";
import Settings from "./pages/Settings/Settings";
import ReferenceNumber from "./pages/ReferenceNumber/ReferenceNumber";
import Products from "./pages/Products/Products";
import AddProduct from "./pages/Products/AddProduct";
import Billing from "./pages/Billing/Billing";
import AddBill from "./pages/Billing/AddBill";
import Payment from "./pages/Billing/Payment";
import BillDetails from "./pages/Billing/BillDetails";
import CustomerList from "./pages/Customers/CustomerList";
import Customers from "./pages/Customers/Customers"; 
import Reports from "./pages/Reports/Reports";
import AppLayout from "./components/Layout/AppLayout";
import PrintSetup from "./components/PrintSetup";
import Receipt from "./components/Receipt";
import BulkPayment from "./pages/Billing/BulkPayment";
import Generalexpences from "./pages/Generalexpences/Generalexpences";
import Users from "./pages/Users/Users";
import AddUser from "./pages/Users/AddUser";
import UserSalary from "./pages/Users/UserSalary";

function ProtectedRoute({ children }) {
  const isLoggedIn = localStorage.getItem("isLoggedIn");
  const token = localStorage.getItem("token");

  if (!isLoggedIn || !token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function AdminRoute({ children }) {
  const isLoggedIn = localStorage.getItem("isLoggedIn");
  const token = localStorage.getItem("token");
  const userStr = localStorage.getItem("user");
  const user = userStr ? JSON.parse(userStr) : null;

  if (!isLoggedIn || !token) {
    return <Navigate to="/login" replace />;
  }

  const role = (user?.role || user?.role_name || "").toLowerCase();
  if (role !== "admin") {
    return <Navigate to={user?.landingPage || "/dashboard"} replace />;
  }

  return children;
}

function App() {
  const [organizations, setOrganizations] = useState([]);
  const [roles, setRoles] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);

  return (
    <FeedbackProvider>
    <BrowserRouter>
      <Routes>
       

        {/* LOGIN */}
        <Route path="/login" element={<Login />} />

        {/* DASHBOARD */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Dashboard />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* ORGANIZATION */}
        <Route
          path="/organization"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Organization
                  organizations={organizations}
                  setOrganizations={setOrganizations}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* ADD ORGANIZATION */}
        <Route
          path="/organization/manage"
          element={
            <ProtectedRoute>
              <AppLayout>
                <ManageOrganization
                  organizations={organizations}
                  setOrganizations={setOrganizations}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* EDIT ORGANIZATION */}
        <Route
          path="/organization/manage/:id"
          element={
            <ProtectedRoute>
              <AppLayout>
                <ManageOrganization
                  organizations={organizations}
                  setOrganizations={setOrganizations}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* COMPANY */}
        <Route
          path="/company"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Company />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* ROLES (ADMIN ONLY) */}
        <Route
          path="/roles"
          element={
            <AdminRoute>
              <AppLayout>
                <Roles
                  roles={roles}
                  setRoles={setRoles}
                />
              </AppLayout>
            </AdminRoute>
          }
        />

        {/* ADD ROLE (ADMIN ONLY) */}
        <Route
          path="/roles/manage"
          element={
            <AdminRoute>
              <AppLayout>
                <ManageRole
                  roles={roles}
                  setRoles={setRoles}
                />
              </AppLayout>
            </AdminRoute>
          }
        />
{/* EDIT ROLE (ADMIN ONLY) */}
        <Route
          path="/roles/manage/:id"
          element={
            <AdminRoute>
              <AppLayout>
                <ManageRole
                  roles={roles}
                  setRoles={setRoles}
                />
              </AppLayout>
            </AdminRoute>
          }
        />

        {/* META DATA */}
        <Route
          path="/metadata"
          element={
            <ProtectedRoute>
              <AppLayout>
                <MetaData />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* REFERENCE NUMBER */}
        <Route
          path="/referencenumber"
          element={
            <ProtectedRoute>
              <AppLayout>
                <ReferenceNumber />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* USERS */}
        <Route
          path="/users"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Users />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* ADD USER / EMPLOYEE */}
        <Route
          path="/users/add"
          element={
            <ProtectedRoute>
              <AppLayout>
                <AddUser />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* EDIT USER / EMPLOYEE */}
        <Route
          path="/users/edit/:id"
          element={
            <ProtectedRoute>
              <AppLayout>
                <AddUser />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* USER SALARY */}
        <Route
          path="/user-salary"
          element={
            <ProtectedRoute>
              <AppLayout>
                <UserSalary />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* PRODUCTS */}
        <Route
          path="/products"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Products
                  products={products}
                  setProducts={setProducts}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* ADD PRODUCT */}
        <Route
          path="/products/add"
          element={
            <ProtectedRoute>
              <AppLayout>
                <AddProduct
                  products={products}
                  setProducts={setProducts}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* EDIT PRODUCT */}
        <Route
          path="/products/edit/:id"
          element={
            <ProtectedRoute>
              <AppLayout>
                <AddProduct
                  products={products}
                  setProducts={setProducts}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* BILLING */}
        <Route
          path="/billing"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Billing />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* ADD BILL */}
        <Route
          path="/billing/add"
          element={
            <ProtectedRoute>
              <AppLayout>
                <AddBill />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* PAYMENT */}
        <Route
          path="/billing/payment"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Payment />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* BILL DETAILS */}
        <Route
          path="/billing/details/:id"
          element={
            <ProtectedRoute>
              <AppLayout>
                <BillDetails />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
  path="/billing/bulk-payment"
  element={
    <ProtectedRoute>
      <AppLayout>
        <BulkPayment />
      </AppLayout>
    </ProtectedRoute>
  }
/>

        {/* CUSTOMERS DIRECTORY */}
        <Route
          path="/customers"
          element={
            <ProtectedRoute>
              <AppLayout>
                <CustomerList
                  customers={customers}
                  setCustomers={setCustomers}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* CUSTOMER FORM VIEW */}
        <Route
          path="/customers/add"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Customers
                  customers={customers}
                  setCustomers={setCustomers}
                />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* REPORTS */}
        <Route
          path="/reports"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Reports />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/generalexpences"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Generalexpences />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* SETTINGS */}
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Settings />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/print-setup"
          element={
            <ProtectedRoute>
              <AppLayout>
                <PrintSetup />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/receipt/:id"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Receipt />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* UNKNOWN URL */}
        <Route
          path="*"
          element={
            <Navigate to="/login" replace />
          }
        />
      </Routes>
    </BrowserRouter>
    </FeedbackProvider>
  );
}

export default App;