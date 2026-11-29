import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const API = 'http://localhost:5000/api/rooms';
const emptyForm = {
  room_number: '',
  floor: '',
  description: '',
  monthly_rate: '',
  capacity: 1,
  has_own_bathroom: false,
  status: 'vacant',
};

export default function Rooms() {
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const authHeader = () => ({
    headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
  });

  const loadRooms = async () => {
    try {
      const { data } = await axios.get(API, authHeader());
      setRooms(data);
    } catch {
      setError('Could not load rooms');
    }
  };

  useEffect(() => {
    loadRooms();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await axios.put(API + '/' + editingId, form, authHeader());
      } else {
        await axios.post(API, form, authHeader());
      }
      setForm(emptyForm);
      setEditingId(null);
      loadRooms();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    }
  };

  const handleEdit = (room) => {
    setEditingId(room.id);
    setForm({
      room_number: room.room_number,
      floor: room.floor || '',
      description: room.description || '',
      monthly_rate: room.monthly_rate,
      capacity: room.capacity,
      has_own_bathroom: !!room.has_own_bathroom,
      status: room.status,
    });
    window.scrollTo(0, 0);
  };

  const handleCancel = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  };

  const handleDelete = async (room) => {
    if (!window.confirm('Delete room ' + room.room_number + '?')) return;
    try {
      await axios.delete(API + '/' + room.id, authHeader());
      loadRooms();
    } catch {
      setError('Could not delete room');
    }
  };

  const filteredRooms = rooms.filter(
    (r) =>
      r.room_number.toLowerCase().includes(search.toLowerCase()) &&
      (statusFilter === 'all' || r.status === statusFilter)
  );

  return (
    <div>
      <h1>Rooms</h1>
      <Link to="/admin">Back to Dashboard</Link>

      <h3>{editingId ? 'Edit Room' : 'Add Room'}</h3>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <p>
  Note: Occupied and Vacant update automatically based on active tenants.
  Use Maintenance to mark a room as unavailable.
</p>
      <form onSubmit={handleSubmit}>
        <input
          placeholder="Room number"
          required
          value={form.room_number}
          onChange={(e) => setForm({ ...form, room_number: e.target.value })}
        />
        <input
          placeholder="Floor"
          value={form.floor}
          onChange={(e) => setForm({ ...form, floor: e.target.value })}
        />
        <input
          placeholder="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <span>₱</span>
<input
  type="number"
  placeholder="Monthly rate (PHP)"
  required
  min="0"
  step="0.01"
  value={form.monthly_rate}
  onChange={(e) => setForm({ ...form, monthly_rate: e.target.value })}
/>
        <input
          type="number"
          placeholder="Capacity"
          min="1"
          value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: e.target.value })}
        />
        <label>
          <input
            type="checkbox"
            checked={form.has_own_bathroom}
            onChange={(e) => setForm({ ...form, has_own_bathroom: e.target.checked })}
          />
          Own bathroom
        </label>
        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
        >
          <option value="vacant">Vacant</option>
          <option value="occupied">Occupied</option>
          <option value="maintenance">Maintenance</option>
        </select>
        <button type="submit">{editingId ? 'Update' : 'Add'}</button>
        {editingId && <button type="button" onClick={handleCancel}>Cancel</button>}
      </form>

      <h3>Room List</h3>
      <input
        placeholder="Search room number"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
        <option value="all">All statuses</option>
        <option value="vacant">Vacant</option>
        <option value="occupied">Occupied</option>
        <option value="maintenance">Maintenance</option>
      </select>

      <table border="1" cellPadding="6">
        <thead>
          <tr>
            <th>Room</th>
            <th>Floor</th>
            <th>Description</th>
            <th>Rate</th>
            <th>Capacity</th>
            <th>Bathroom</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filteredRooms.map((room) => (
            <tr key={room.id}>
              <td>{room.room_number}</td>
              <td>{room.floor}</td>
              <td>{room.description}</td>
              <td>
  {Number(room.monthly_rate).toLocaleString('en-PH', {
    style: 'currency',
    currency: 'PHP',
  })}
</td>
              <td>{room.capacity}</td>
              <td>{room.has_own_bathroom ? 'Yes' : 'No'}</td>
              <td style={{ textTransform: 'capitalize' }}>{room.status}</td>
              <td>
                <button onClick={() => handleEdit(room)}>Edit</button>{' '}
                <button onClick={() => handleDelete(room)}>Delete</button>
              </td>
            </tr>
          ))}
          {filteredRooms.length === 0 && (
            <tr>
              <td colSpan="8">No rooms found</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}