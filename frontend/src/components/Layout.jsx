import { NavLink, Outlet, useNavigate } from 'react-router-dom';

export default function Layout() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <h2>Upa Tracker</h2>
        <NavLink to="/admin" end>Dashboard</NavLink>
        <NavLink to="/admin/rooms">Rooms</NavLink>
        <NavLink to="/admin/tenants">Tenants</NavLink>
        <NavLink to="/admin/bills">Bills</NavLink>
        <NavLink to="/admin/reports">Reports</NavLink>
        <NavLink to="/admin/logs">Activity Logs</NavLink>
        <button onClick={handleLogout}>Logout</button>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}