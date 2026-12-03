import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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

const icons = {
  'Occupancy rate': '🏠',
  Rooms: '🛏️',
  'Active tenants': '👥',
  'Total collected': '💰',
  'Collected this month': '📅',
  'Total unpaid': '🧾',
  'Overdue tenants': '⚠️',
  'Due in 7 days': '⏰',
};

function Card({ title, value, note, color }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icons[title]}</div>
      <div>
        <div className="stat-title">{title}</div>
        <div className="stat-value" style={{ color }}>{value}</div>
        {note && <div className="stat-note">{note}</div>}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  
  useEffect(() => {
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/dashboard`, {
        headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
      })
      .then((res) => setData(res.data))
      .catch(() => setError('Could not load dashboard'));
  }, []);

  return (
    <div>
      <h1>Admin Dashboard</h1>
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
            <Card
  title="Due in 7 days"
  value={data.due_soon_bills.length}
  note="bill(s) due soon"
  color={data.due_soon_bills.length > 0 ? 'darkorange' : undefined}
/>
          </div>
          <h3>Due in the Next 7 Days</h3>
<table border="1" cellPadding="6">
  <thead>
    <tr>
      <th>Tenant</th>
      <th>Room</th>
      <th>Month</th>
      <th>Balance</th>
      <th>Due Date</th>
      <th>Due In</th>
      <th>Action</th>
    </tr>
  </thead>
  <tbody>
    {data.due_soon_bills.map((b) => (
      <tr key={b.id}>
        <td>{b.full_name}</td>
        <td>{b.room_number || 'None'}</td>
        <td>{formatMonth(b.billing_month)}</td>
        <td>{peso(b.total_amount - b.amount_paid)}</td>
        <td>{formatDate(b.due_date)}</td>
        <td>
          {b.days_left === 0
            ? 'Today'
            : b.days_left === 1
            ? 'Tomorrow'
            : b.days_left + ' days'}
        </td>
        <td>
          <Link to={'/admin/bills/' + b.id + '/payments'}>Record payment</Link>
        </td>
      </tr>
    ))}
    {data.due_soon_bills.length === 0 && (
      <tr>
        <td colSpan="7">No bills due in the next 7 days</td>
      </tr>
    )}
  </tbody>
</table>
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