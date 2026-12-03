import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import StatusBadge from '../components/StatusBadge';

const API = `${import.meta.env.VITE_API_URL}/api`;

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

const today = () => new Date().toLocaleDateString('en-CA');

const emptyForm = () => ({
  amount: '',
  payment_date: today(),
  method: 'cash',
  reference_no: '',
});

export default function Payments() {
  const { id } = useParams();
  const [bill, setBill] = useState(null);
  const [payments, setPayments] = useState([]);
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');

  const authHeader = () => ({
    headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
  });

  const loadData = async () => {
    try {
      const [billRes, payRes] = await Promise.all([
        axios.get(API + '/bills/' + id, authHeader()),
        axios.get(API + '/bills/' + id + '/payments', authHeader()),
      ]);
      setBill(billRes.data);
      setPayments(payRes.data);
    } catch {
      setError('Could not load bill');
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await axios.post(API + '/bills/' + id + '/payments', form, authHeader());
      setForm(emptyForm());
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    }
  };

  const handleDelete = async (payment) => {
    if (!window.confirm('Delete this payment of ' + peso(payment.amount) + '?')) return;
    try {
      await axios.delete(API + '/payments/' + payment.id, authHeader());
      loadData();
    } catch {
      setError('Could not delete payment');
    }
  };

  const balance = bill ? Math.max(bill.total_amount - bill.amount_paid, 0) : 0;

  return (
    <div>
      <h1>Payments</h1>
      <Link to="/admin/bills">Back to Bills</Link>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {bill && (
        <div>
          <h3>
            {bill.full_name}
            {bill.room_number ? ' (Room ' + bill.room_number + ')' : ''} -{' '}
            {formatMonth(bill.billing_month)}
          </h3>
          <p>Total: {peso(bill.total_amount)}</p>
          <p>Paid: {peso(bill.amount_paid)}</p>
          <p>Balance: {peso(balance)}</p>
          <p>Due date: {formatDate(bill.due_date)}</p>
          <p>Status: <StatusBadge status={bill.status} /></p>

          {balance > 0 ? (
            <div>
              <h3>Record Payment</h3>
              <form onSubmit={handleSubmit}>
                <span>₱</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Amount"
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
                <input
                  type="date"
                  required
                  value={form.payment_date}
                  onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
                />
                <select
                  value={form.method}
                  onChange={(e) => setForm({ ...form, method: e.target.value })}
                >
                  <option value="cash">Cash</option>
                  <option value="gcash">GCash</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="other">Other</option>
                </select>
                <input
                  placeholder="Reference no. (optional)"
                  value={form.reference_no}
                  onChange={(e) => setForm({ ...form, reference_no: e.target.value })}
                />
                <button type="submit">Record</button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, amount: balance })}
                >
                  Pay full balance
                </button>
              </form>
            </div>
          ) : (
            <p>This bill is fully paid.</p>
          )}
        </div>
      )}

      <h3>Payment History</h3>
      <table border="1" cellPadding="6">
        <thead>
          <tr>
            <th>Date</th>
            <th>Amount</th>
            <th>Method</th>
            <th>Reference</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p.id}>
              <td>{formatDate(p.payment_date)}</td>
              <td>{peso(p.amount)}</td>
              <td>{methodLabels[p.method]}</td>
              <td>{p.reference_no}</td>
              <td>
  <Link to={'/receipt/' + p.id}>Print receipt</Link>{' '}
  <button onClick={() => handleDelete(p)}>Delete</button>
</td>
            </tr>
          ))}
          {payments.length === 0 && (
            <tr>
              <td colSpan="5">No payments yet</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}