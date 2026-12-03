import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import StatusBadge from '../components/StatusBadge';

const peso = (n) =>
  Number(n).toLocaleString('en-PH', { style: 'currency', currency: 'PHP' });

const formatMonth = (d) =>
  new Date(d.slice(0, 7) + '-01T00:00:00').toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
  });

const formatDate = (d) =>
  new Date(d.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

const balanceOf = (b) => Math.max(Number(b.total_amount) - Number(b.amount_paid), 0);

const thisMonth = () => new Date().toLocaleDateString('en-CA').slice(0, 7);

// Turns rows into CSV text and downloads it
const downloadCSV = (filename, headers, rows) => {
  const escape = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  const lines = [headers, ...rows].map((row) => row.map(escape).join(','));
  // The \uFEFF at the start makes Excel read the file correctly
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export default function Reports() {
  const [bills, setBills] = useState([]);
  const [month, setMonth] = useState(thisMonth());
  const [error, setError] = useState('');

  useEffect(() => {
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/bills`, {
        headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
      })
      .then((res) => setBills(res.data))
      .catch(() => setError('Could not load reports'));
  }, []);

  const monthlyBills = bills.filter((b) => b.billing_month.slice(0, 7) === month);
  const unpaidBills = bills.filter((b) => balanceOf(b) > 0);

  const monthlyTotals = monthlyBills.reduce(
    (t, b) => ({
      billed: t.billed + Number(b.total_amount),
      paid: t.paid + Number(b.amount_paid),
      balance: t.balance + balanceOf(b),
    }),
    { billed: 0, paid: 0, balance: 0 }
  );
  const unpaidTotal = unpaidBills.reduce((sum, b) => sum + balanceOf(b), 0);

  const exportMonthly = () =>
    downloadCSV(
      'collection-report-' + month + '.csv',
      ['Tenant', 'Room', 'Month', 'Total Billed', 'Amount Paid', 'Balance', 'Due Date', 'Status'],
      monthlyBills.map((b) => [
        b.full_name,
        b.room_number || '',
        b.billing_month.slice(0, 7),
        Number(b.total_amount).toFixed(2),
        Number(b.amount_paid).toFixed(2),
        balanceOf(b).toFixed(2),
        b.due_date.slice(0, 10),
        b.status,
      ])
    );

  const exportUnpaid = () =>
    downloadCSV(
      'unpaid-overdue-report.csv',
      ['Tenant', 'Room', 'Month', 'Total Billed', 'Amount Paid', 'Balance', 'Due Date', 'Status'],
      unpaidBills.map((b) => [
        b.full_name,
        b.room_number || '',
        b.billing_month.slice(0, 7),
        Number(b.total_amount).toFixed(2),
        Number(b.amount_paid).toFixed(2),
        balanceOf(b).toFixed(2),
        b.due_date.slice(0, 10),
        b.status,
      ])
    );

  const renderRows = (list) =>
    list.map((b) => (
      <tr key={b.id}>
        <td>{b.full_name}</td>
        <td>{b.room_number || 'None'}</td>
        <td>{formatMonth(b.billing_month)}</td>
        <td>{peso(b.total_amount)}</td>
        <td>{peso(b.amount_paid)}</td>
        <td>{peso(balanceOf(b))}</td>
        <td>{formatDate(b.due_date)}</td>
        <td><StatusBadge status={b.status} /></td>
      </tr>
    ));

  const tableHead = (
    <thead>
      <tr>
        <th>Tenant</th>
        <th>Room</th>
        <th>Month</th>
        <th>Total</th>
        <th>Paid</th>
        <th>Balance</th>
        <th>Due Date</th>
        <th>Status</th>
      </tr>
    </thead>
  );

  return (
    <div>
      <h1>Reports</h1>
      <Link to="/admin">Back to Dashboard</Link>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      <h2>Monthly Collection Report</h2>
      <label>
        Month:{' '}
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </label>{' '}
      <button onClick={exportMonthly} disabled={monthlyBills.length === 0}>
        Download CSV
      </button>
      <p>
        Billed: {peso(monthlyTotals.billed)} | Collected: {peso(monthlyTotals.paid)} |
        Remaining: {peso(monthlyTotals.balance)}
      </p>
      <table border="1" cellPadding="6">
        {tableHead}
        <tbody>
          {renderRows(monthlyBills)}
          {monthlyBills.length === 0 && (
            <tr>
              <td colSpan="8">No bills for this month</td>
            </tr>
          )}
        </tbody>
      </table>

      <h2>Unpaid and Overdue Report</h2>
      <button onClick={exportUnpaid} disabled={unpaidBills.length === 0}>
        Download CSV
      </button>
      <p>Total unpaid: {peso(unpaidTotal)}</p>
      <table border="1" cellPadding="6">
        {tableHead}
        <tbody>
          {renderRows(unpaidBills)}
          {unpaidBills.length === 0 && (
            <tr>
              <td colSpan="8">No unpaid bills</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}