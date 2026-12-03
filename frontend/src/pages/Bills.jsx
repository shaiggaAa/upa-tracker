import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import StatusBadge from '../components/StatusBadge';

const API = `${import.meta.env.VITE_API_URL}/api`;
const emptyForm = {
  tenant_id: '',
  billing_month: '',
  rent_amount: '',
  water_amount: '',
  electricity_amount: '',
  other_amount: '',
  other_description: '',
  due_date: '',
};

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

export default function Bills() {
  const [bills, setBills] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [genForm, setGenForm] = useState({ billing_month: '', due_date: '' });
  const [genMessage, setGenMessage] = useState('');

  const authHeader = () => ({
    headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
  });

  const loadData = async () => {
    try {
      const [billRes, tenantRes] = await Promise.all([
        axios.get(API + '/bills', authHeader()),
        axios.get(API + '/tenants', authHeader()),
      ]);
      setBills(billRes.data);
      setTenants(tenantRes.data.filter((t) => t.status === 'active'));
    } catch {
      setError('Could not load data');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await axios.put(API + '/bills/' + editingId, form, authHeader());
      } else {
        await axios.post(API + '/bills', form, authHeader());
      }
      setForm(emptyForm);
      setEditingId(null);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    }
  };

  const handleEdit = (bill) => {
    setEditingId(bill.id);
    setForm({
      tenant_id: bill.tenant_id,
      billing_month: bill.billing_month.slice(0, 7),
      rent_amount: bill.rent_amount,
      water_amount: bill.water_amount,
      electricity_amount: bill.electricity_amount,
      other_amount: bill.other_amount,
      other_description: bill.other_description || '',
      due_date: bill.due_date.slice(0, 10),
    });
    window.scrollTo(0, 0);
  };

  const handleCancel = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  };

  const handleGenerateAll = async (e) => {
  e.preventDefault();
  setError('');
  setGenMessage('');
  if (!window.confirm('Generate bills for all active tenants for this month?')) return;
  try {
    const { data } = await axios.post(API + '/bills/generate-all', genForm, authHeader());
    setGenMessage(
      data.created + ' bill(s) created. ' +
      data.alreadyBilled + ' already had a bill. ' +
      data.noRoom + ' skipped (no room assigned).'
    );
    setGenForm({ billing_month: '', due_date: '' });
    loadData();
  } catch (err) {
    setError(err.response?.data?.message || 'Something went wrong');
  }
};

  const handleDelete = async (bill) => {
    if (!window.confirm('Delete the bill of ' + bill.full_name + ' for ' + formatMonth(bill.billing_month) + '?')) return;
    try {
      await axios.delete(API + '/bills/' + bill.id, authHeader());
      loadData();
    } catch {
      setError('Could not delete bill');
    }
  };

  const filteredBills = bills.filter(
    (b) =>
      (b.full_name.toLowerCase().includes(search.toLowerCase()) ||
        (b.room_number || '').toLowerCase().includes(search.toLowerCase())) &&
      (!monthFilter || b.billing_month.slice(0, 7) === monthFilter) &&
      (statusFilter === 'all' || b.status === statusFilter)
  );

  return (
    <div>
      <h1>Bills</h1>
      <Link to="/admin">Back to Dashboard</Link>

      <h3>Generate Bills for All Tenants</h3>
<form onSubmit={handleGenerateAll}>
  <label>
    Month:{' '}
    <input
      type="month"
      required
      value={genForm.billing_month}
      onChange={(e) => setGenForm({ ...genForm, billing_month: e.target.value })}
    />
  </label>
  <label>
    Due date:{' '}
    <input
      type="date"
      required
      value={genForm.due_date}
      onChange={(e) => setGenForm({ ...genForm, due_date: e.target.value })}
    />
  </label>
  <button type="submit">Generate for all</button>
</form>
{genMessage && <p style={{ color: 'green' }}>{genMessage}</p>}

      <h3>{editingId ? 'Edit Bill' : 'Generate Bill'}</h3>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <select
          required
          disabled={!!editingId}
          value={form.tenant_id}
          onChange={(e) => setForm({ ...form, tenant_id: e.target.value })}
        >
          <option value="">Select tenant</option>
          {tenants.map((t) => (
            <option key={t.id} value={t.id}>
              {t.full_name}
              {t.room_number ? ' (Room ' + t.room_number + ')' : ''}
            </option>
          ))}
        </select>
        <input
          type="month"
          required
          disabled={!!editingId}
          value={form.billing_month}
          onChange={(e) => setForm({ ...form, billing_month: e.target.value })}
        />
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder={editingId ? 'Rent (₱)' : 'Rent (₱) - blank = room rate'}
          required={!!editingId}
          value={form.rent_amount}
          onChange={(e) => setForm({ ...form, rent_amount: e.target.value })}
        />
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Water (₱)"
          value={form.water_amount}
          onChange={(e) => setForm({ ...form, water_amount: e.target.value })}
        />
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Electricity (₱)"
          value={form.electricity_amount}
          onChange={(e) => setForm({ ...form, electricity_amount: e.target.value })}
        />
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Other charges (₱)"
          value={form.other_amount}
          onChange={(e) => setForm({ ...form, other_amount: e.target.value })}
        />
        <input
          placeholder="Other charges description"
          value={form.other_description}
          onChange={(e) => setForm({ ...form, other_description: e.target.value })}
        />
        <label>
          Due date:{' '}
          <input
            type="date"
            required
            value={form.due_date}
            onChange={(e) => setForm({ ...form, due_date: e.target.value })}
          />
        </label>
        <button type="submit">{editingId ? 'Update' : 'Generate'}</button>
        {editingId && <button type="button" onClick={handleCancel}>Cancel</button>}
      </form>

      <h3>Bill List</h3>
      <input
        placeholder="Search tenant or room"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <input
        type="month"
        value={monthFilter}
        onChange={(e) => setMonthFilter(e.target.value)}
      />
      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
        <option value="all">All statuses</option>
        <option value="unpaid">Unpaid</option>
        <option value="partial">Partial</option>
        <option value="paid">Paid</option>
        <option value="overdue">Overdue</option>
      </select>
      <button onClick={() => { setSearch(''); setMonthFilter(''); setStatusFilter('all'); }}>
        Clear filters
      </button>

      <table border="1" cellPadding="6">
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
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filteredBills.map((bill) => (
            <tr key={bill.id}>
              <td>{bill.full_name}</td>
              <td>{bill.room_number || 'None'}</td>
              <td>{formatMonth(bill.billing_month)}</td>
              <td>{peso(bill.total_amount)}</td>
              <td>{peso(bill.amount_paid)}</td>
              <td>{peso(Math.max(bill.total_amount - bill.amount_paid, 0))}</td>
              <td>{formatDate(bill.due_date)}</td>
              <td><StatusBadge status={bill.status} /></td>
              <td>
  <Link to={'/admin/bills/' + bill.id + '/payments'}>Payments</Link>{' '}
  <button onClick={() => handleEdit(bill)}>Edit</button>{' '}
  <button onClick={() => handleDelete(bill)}>Delete</button>
</td>
            </tr>
          ))}
          {filteredBills.length === 0 && (
            <tr>
              <td colSpan="9">No bills found</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}