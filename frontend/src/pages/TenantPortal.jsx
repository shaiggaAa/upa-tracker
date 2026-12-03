import { useEffect, useState } from 'react';
import axios from 'axios';
import StatusBadge from '../components/StatusBadge';
import { useNavigate, Link } from 'react-router-dom';

const peso = (n) =>
  Number(n).toLocaleString('en-PH', { style: 'currency', currency: 'PHP' });

const formatDate = (d) =>
  d
    ? new Date(d.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-PH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '';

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

const daysUntil = (d) =>
  Math.round(
    (new Date(d.slice(0, 10) + 'T00:00:00') - new Date(new Date().toDateString())) /
      86400000
  );

export default function TenantPortal() {
  const [account, setAccount] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/my/account`, {
        headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
      })
      .then((res) => setAccount(res.data))
      .catch(() => setError('Could not load your account'));
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const totalBalance = account?.linked
    ? account.bills.reduce(
        (sum, b) => sum + Math.max(b.total_amount - b.amount_paid, 0),
        0
      )
    : 0;

  const overdueCount = account?.linked
    ? account.bills.filter((b) => b.status === 'overdue').length
    : 0;

      const dueSoon = account?.linked
    ? account.bills.filter(
        (b) => b.status !== 'paid' && b.status !== 'overdue' && daysUntil(b.due_date) <= 7
      )
    : [];

  return (
    <div>
      <h1>Tenant Portal</h1>
      <button onClick={handleLogout}>Logout</button>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {account && !account.linked && (
        <p>
          Your account is not linked to a tenant record yet. Please ask the
          landlord to add a tenant record with the same email you registered with.
        </p>
      )}

      {account?.linked && (
        <div>
          <h3>{account.tenant.full_name}</h3>
          <p>Room: {account.tenant.room_number || 'None assigned'}</p>
          {account.tenant.room_photo && (
  <img
    className="portal-room-photo"
    src={`${import.meta.env.VITE_API_URL}/uploads/` + account.tenant.room_photo}
    alt="My room"
  />
)}
          <p>Move-in date: {formatDate(account.tenant.move_in_date) || 'Not set'}</p>

          <h3>Total balance: {peso(totalBalance)}</h3>
          {overdueCount > 0 && (
            <p style={{ color: 'red' }}>
              You have {overdueCount} overdue bill{overdueCount > 1 ? 's' : ''}.
            </p>
          )}

          <h3>Total balance: {peso(totalBalance)}</h3>
{overdueCount > 0 && (
  <p style={{ color: 'red' }}>
    You have {overdueCount} overdue bill{overdueCount > 1 ? 's' : ''}.
  </p>
)}

{dueSoon.map((b) => (
  <p key={b.id} style={{ color: 'darkorange' }}>
    Reminder: your {formatMonth(b.billing_month)} bill is due{' '}
    {daysUntil(b.due_date) === 0
      ? 'today'
      : daysUntil(b.due_date) === 1
      ? 'tomorrow'
      : 'in ' + daysUntil(b.due_date) + ' days'}{' '}
    ({formatDate(b.due_date)}).
  </p>
))}

<h3>My Bills</h3>

          <h3>My Bills</h3>
          <table border="1" cellPadding="6">
            <thead>
              <tr>
                <th>Month</th>
                <th>Rent</th>
                <th>Water</th>
                <th>Electricity</th>
                <th>Other</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Due Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {account.bills.map((b) => (
                <tr key={b.id}>
                  <td>{formatMonth(b.billing_month)}</td>
                  <td>{peso(b.rent_amount)}</td>
                  <td>{peso(b.water_amount)}</td>
                  <td>{peso(b.electricity_amount)}</td>
                  <td>
                    {peso(b.other_amount)}
                    {b.other_description ? ' (' + b.other_description + ')' : ''}
                  </td>
                  <td>{peso(b.total_amount)}</td>
                  <td>{peso(b.amount_paid)}</td>
                  <td>{peso(Math.max(b.total_amount - b.amount_paid, 0))}</td>
                  <td>{formatDate(b.due_date)}</td>
                  <td><StatusBadge status={b.status} /></td>
                </tr>
              ))}
              {account.bills.length === 0 && (
                <tr>
                  <td colSpan="10">No bills yet</td>
                </tr>
              )}
            </tbody>
          </table>

          <h3>Payment History</h3>
          <table border="1" cellPadding="6">
            <thead>
              <tr>
                <th>Date</th>
                <th>For</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {account.payments.map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.payment_date)}</td>
                  <td>{formatMonth(p.billing_month)}</td>
                  <td>{peso(p.amount)}</td>
                  <td>{methodLabels[p.method]}</td>
                  <td>{p.reference_no}</td>
                  <td><Link to={'/receipt/' + p.id}>Print receipt</Link></td>
                </tr>
              ))}
              {account.payments.length === 0 && (
                <tr>
                  <td colSpan="6">No payments yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}