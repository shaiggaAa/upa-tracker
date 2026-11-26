import { BrowserRouter, Routes, Route, Navigate, useNavigate, Link } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import ActivityLogs from './pages/ActivityLogs';
import Rooms from './pages/Rooms';
import ProtectedRoute from './components/ProtectedRoute';
import Tenants from './pages/Tenants';
import Bills from './pages/Bills';
import Payments from './pages/Payments';

function LogoutButton() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  return <button onClick={handleLogout}>Logout</button>;
}

const AdminHome = () => (
  <div>
    <h1>Admin Dashboard (coming soon)</h1>
    <Link to="/admin/rooms">Manage Rooms</Link>
    <br />
    <Link to="/admin/tenants">Manage Tenants</Link>
<br />
    <Link to="/admin/bills">Manage Bills</Link>
<br />
    <Link to="/admin/logs">View Activity Logs</Link>
    <br />
    <LogoutButton />
  </div>
);

const TenantHome = () => (
  <div>
    <h1>Tenant Portal (coming soon)</h1>
    <LogoutButton />
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute role="admin">
              <AdminHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/rooms"
          element={
            <ProtectedRoute role="admin">
              <Rooms />
            </ProtectedRoute>
          }
        />
        <Route
  path="/admin/tenants"
  element={
    <ProtectedRoute role="admin">
      <Tenants />
    </ProtectedRoute>
  }
/>
      <Route
  path="/admin/bills"
  element={
    <ProtectedRoute role="admin">
      <Bills />
    </ProtectedRoute>
  }
/>
       <Route
  path="/admin/bills/:id/payments"
  element={
    <ProtectedRoute role="admin">
      <Payments />
    </ProtectedRoute>
  }
/>
        <Route
          path="/admin/logs"
          element={
            <ProtectedRoute role="admin">
              <ActivityLogs />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tenant"
          element={
            <ProtectedRoute role="tenant">
              <TenantHome />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    </BrowserRouter>
  );
}