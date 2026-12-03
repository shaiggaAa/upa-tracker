import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import ActivityLogs from './pages/ActivityLogs';
import Rooms from './pages/Rooms';
import RoomPhotos from './pages/RoomPhotos';
import Tenants from './pages/Tenants';
import Bills from './pages/Bills';
import Payments from './pages/Payments';
import TenantPortal from './pages/TenantPortal';
import AdminDashboard from './pages/AdminDashboard';
import Reports from './pages/Reports';
import Receipt from './pages/Receipt';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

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
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="rooms" element={<Rooms />} />
          <Route path="rooms/:id/photos" element={<RoomPhotos />} />
          <Route path="tenants" element={<Tenants />} />
          <Route path="bills" element={<Bills />} />
          <Route path="bills/:id/payments" element={<Payments />} />
          <Route path="reports" element={<Reports />} />
          <Route path="logs" element={<ActivityLogs />} />
        </Route>

        <Route
          path="/tenant"
          element={
            <ProtectedRoute role="tenant">
              <TenantPortal />
            </ProtectedRoute>
          }
        />
        <Route
  path="/receipt/:id"
  element={
    localStorage.getItem('token') ? <Receipt /> : <Navigate to="/login" />
  }
/>
        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    </BrowserRouter>
  );
}