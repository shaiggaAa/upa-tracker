import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import StatusBadge from '../components/StatusBadge';

const API = `${import.meta.env.VITE_API_URL}/api`;
const emptyForm = {
  full_name: '',
  contact_number: '',
  email: '',
  room_id: '',
  move_in_date: '',
  status: 'active',
};

export default function Tenants() {
  const [tenants, setTenants] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const authHeader = () => ({
    headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
  });

  const loadData = async () => {
    try {
      const [tenantRes, roomRes] = await Promise.all([
        axios.get(API + '/tenants', authHeader()),
        axios.get(API + '/rooms', authHeader()),
      ]);
      setTenants(tenantRes.data);
      setRooms(roomRes.data);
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
        await axios.put(API + '/tenants/' + editingId, form, authHeader());
      } else {
        await axios.post(API + '/tenants', form, authHeader());
      }
      setForm(emptyForm);
      setEditingId(null);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    }
  };

  const handleEdit = (tenant) => {
    setEditingId(tenant.id);
    setForm({
      full_name: tenant.full_name,
      contact_number: tenant.contact_number || '',
      email: tenant.email || '',
      room_id: tenant.room_id || '',
      move_in_date: tenant.move_in_date ? tenant.move_in_date.slice(0, 10) : '',
      status: tenant.status,
    });
    window.scrollTo(0, 0);
  };

  const handleCancel = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  };

  const handleDelete = async (tenant) => {
    if (!window.confirm('Delete tenant ' + tenant.full_name + '?')) return;
    try {
      await axios.delete(API + '/tenants/' + tenant.id, authHeader());
      loadData();
    } catch {
      setError('Could not delete tenant');
    }
  };

  const filteredTenants = tenants.filter(
    (t) =>
      (t.full_name.toLowerCase().includes(search.toLowerCase()) ||
        (t.room_number || '').toLowerCase().includes(search.toLowerCase())) &&
      (statusFilter === 'all' || t.status === statusFilter)
  );

  const formatDate = (d) =>
    d
      ? new Date(d).toLocaleDateString('en-PH', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : '';

  return (
    <div>
      <h1>Tenants</h1>
      <Link to="/admin">Back to Dashboard</Link>

      <h3>{editingId ? 'Edit Tenant' : 'Add Tenant'}</h3>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <input
          placeholder="Full name"
          required
          value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
        />
        <input
          placeholder="Contact number"
          value={form.contact_number}
          onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
        />
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <select
          value={form.room_id}
          onChange={(e) => setForm({ ...form, room_id: e.target.value })}
        >
          <option value="">No room assigned</option>
          {rooms.map((room) => (
            <option key={room.id} value={room.id}>
              Room {room.room_number}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={form.move_in_date}
          onChange={(e) => setForm({ ...form, move_in_date: e.target.value })}
        />
        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
        >
          <option value="active">Active</option>
          <option value="moved_out">Moved out</option>
        </select>
        <button type="submit">{editingId ? 'Update' : 'Add'}</button>
        {editingId && <button type="button" onClick={handleCancel}>Cancel</button>}
      </form>

      <h3>Tenant List</h3>
      <input
        placeholder="Search name or room"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
        <option value="all">All statuses</option>
        <option value="active">Active</option>
        <option value="moved_out">Moved out</option>
      </select>

      <table border="1" cellPadding="6">
        <thead>
          <tr>
            <th>Name</th>
            <th>Contact</th>
            <th>Email</th>
            <th>Room</th>
            <th>Move-in Date</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filteredTenants.map((tenant) => (
            <tr key={tenant.id}>
              <td>{tenant.full_name}</td>
              <td>{tenant.contact_number}</td>
              <td>{tenant.email}</td>
              <td>{tenant.room_number || 'None'}</td>
              <td>{formatDate(tenant.move_in_date)}</td>
              <td><StatusBadge status={tenant.status} /></td>
              <td>
                <button onClick={() => handleEdit(tenant)}>Edit</button>{' '}
                <button onClick={() => handleDelete(tenant)}>Delete</button>
              </td>
            </tr>
          ))}
          {filteredTenants.length === 0 && (
            <tr>
              <td colSpan="7">No tenants found</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}