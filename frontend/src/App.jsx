import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import ActivityLogs from './pages/ActivityLogs';
import Rooms from './pages/Rooms';
import Tenants from './pages/Tenants';
import Bills from './pages/Bills';
import Payments from './pages/Payments';
import TenantPortal from './pages/TenantPortal';
import AdminDashboard from './pages/AdminDashboard';
import Reports from './pages/Reports';
import ProtectedRoute from './components/ProtectedRoute';

const admin = (page) => <ProtectedRoute role="admin">{page}</ProtectedRoute>;

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/admin" element={admin(<AdminDashboard />)} />
        <Route path="/admin/rooms" element={admin(<Rooms />)} />
        <Route path="/admin/tenants" element={admin(<Tenants />)} />
        <Route path="/admin/bills" element={admin(<Bills />)} />
        <Route path="/admin/bills/:id/payments" element={admin(<Payments />)} />
        <Route path="/admin/logs" element={admin(<ActivityLogs />)} />
        <Route path="/admin/reports" element={admin(<Reports />)} />
        <Route
          path="/tenant"
          element={
            <ProtectedRoute role="tenant">
              <TenantPortal />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    </BrowserRouter>
  );
}