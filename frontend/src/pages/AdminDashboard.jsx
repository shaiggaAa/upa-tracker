import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';

const peso = (n) =>
  Number(n).toLocaleString('en-PH', { style: 'currency', currency: 'PHP' });

const formatDate = (d) =>
  new Date(d.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

const formatMonth = (d) =>
  new Date(d.slice(0, 7) + '-01T00:00:00').toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
  });

const methodLabels = {
  cash: 'Cash',
  gcash: 'GCash',
  bank_transfer: 'Bank transfer',
  other: 'Other',
};

const cardStyle = {
  border: '1px solid #666',
  borderRadius: '8px',
  padding: '12px 20px',
  minWidth: '170px',
};

function Card({ title, value, note, color }) {
  return (
    <div style={cardStyle}>
      <div style={{ fontSize: '14px', opacity: 0.8 }}>{title}</div>
      <div style={{ fontSize: '26px', fontWeight: 'bold', color }}>{value}</div>
      {note && <div style={{ fontSize: '12px', opacity: 0.8 }}>{note}</div>}
    </div>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    axios
      .get('http://localhost:5000/api/dashboard', {
        headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
      })
      .then((res) => setData(res.data))
      .catch(() => setError('Could not load dashboard'));
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  return (
    <div>
      <h1>Admin Dashboard</h1>
      <nav>
        <Link to="/admin/rooms">Rooms</Link>{' | '}
        <Link to="/admin/tenants">Tenants</Link>{' | '}
        <Link to="/admin/bills">Bills</Link>{' | '}
        <Link to="/admin/reports">Reports</Link>{' | '}
        <Link to="/admin/logs">Activity Logs</Link>{' | '}
        <button onClick={handleLogout}>Logout</button>
      </nav>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {data && (
        <div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', margin: '20px 0' }}>
            <Card
              title="Occupancy rate"
              value={data.rooms.occupancy_rate + '%'}
              note={data.rooms.occupied + ' of ' + data.rooms.total + ' rooms occupied'}
            />
            <Card
              title="Rooms"
              value={data.rooms.vacant + ' vacant'}
              note={data.rooms.maintenance + ' under maintenance'}
            />
            <Card title="Active tenants" value={data.active_tenants} />
            <Card title="Total collected" value={peso(data.total_collected)} />
            <Card title="Collected this month" value={peso(data.collected_this_month)} />
            <Card title="Total unpaid" value={peso(data.total_unpaid)} color="orange" />
            <Card
              title="Overdue tenants"
              value={data.overdue_tenants}
              note={data.overdue_bills.length + ' overdue bill(s)'}
              color={data.overdue_tenants > 0 ? 'red' : undefined}
            />
          </div>

          <h3>Overdue Bills</h3>
          <table border="1" cellPadding="6">
            <thead>
              <tr>
                <th>Tenant</th>
                <th>Room</th>
                <th>Month</th>
                <th>Balance</th>
                <th>Due Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.overdue_bills.map((b) => (
                <tr key={b.id}>
                  <td>{b.full_name}</td>
                  <td>{b.room_number || 'None'}</td>
                  <td>{formatMonth(b.billing_month)}</td>
                  <td>{peso(b.total_amount - b.amount_paid)}</td>
                  <td>{formatDate(b.due_date)}</td>
                  <td>
                    <Link to={'/admin/bills/' + b.id + '/payments'}>Record payment</Link>
                  </td>
                </tr>
              ))}
              {data.overdue_bills.length === 0 && (
                <tr>
                  <td colSpan="6">No overdue bills</td>
                </tr>
              )}
            </tbody>
          </table>

          <h3>Recent Payments</h3>
          <table border="1" cellPadding="6">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tenant</th>
                <th>Amount</th>
                <th>Method</th>
              </tr>
            </thead>
            <tbody>
              {data.recent_payments.map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.payment_date)}</td>
                  <td>{p.full_name}</td>
                  <td>{peso(p.amount)}</td>
                  <td>{methodLabels[p.method]}</td>
                </tr>
              ))}
              {data.recent_payments.length === 0 && (
                <tr>
                  <td colSpan="4">No payments yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}