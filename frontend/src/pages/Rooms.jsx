import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import StatusBadge from '../components/StatusBadge';

const API = `${import.meta.env.VITE_API_URL}/api/rooms`;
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
  const [view, setView] = useState('cards');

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

      <span className="view-toggle">
  <button className={view === 'cards' ? 'active' : ''} onClick={() => setView('cards')}>
    Cards
  </button>
  <button className={view === 'table' ? 'active' : ''} onClick={() => setView('table')}>
    Table
  </button>
</span>

{view === 'cards' && (
  <div className="room-grid">
    {filteredRooms.map((room) => (
      <div className="room-card" key={room.id}>
        {room.cover_photo ? (
          <img src={`${import.meta.env.VITE_API_URL}/uploads/` + room.cover_photo} alt="Room" />
        ) : (
          <div className="room-card-empty">No photo</div>
        )}
        <div className="room-card-body">
          <div className="room-card-top">
            <h3>Room {room.room_number}</h3>
            <StatusBadge status={room.status} />
          </div>
          <div className="room-card-rate">
            {Number(room.monthly_rate).toLocaleString('en-PH', {
              style: 'currency',
              currency: 'PHP',
            })}
            <span style={{ fontSize: '13px', fontWeight: 400 }}> / month</span>
          </div>
          <p className="room-card-meta">
            {room.floor ? room.floor + ' floor' : 'Floor not set'} | Capacity {room.capacity} |{' '}
            {room.has_own_bathroom ? 'Own bathroom' : 'Shared bathroom'}
          </p>
          {room.description && <p className="room-card-meta">{room.description}</p>}
          <div className="room-card-actions">
            <Link to={'/admin/rooms/' + room.id + '/photos'}>Photos</Link>
            <button onClick={() => handleEdit(room)}>Edit</button>
            <button className="btn-danger" onClick={() => handleDelete(room)}>Delete</button>
          </div>
        </div>
      </div>
    ))}
    {filteredRooms.length === 0 && <p>No rooms found</p>}
  </div>
)}

      <table border="1" cellPadding="6" style={{ display: view === 'table' ? 'table' : 'none' }}>
        <thead>
          <tr>
            <th>Room</th>
            <th>Photo</th>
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
              <td>
  {room.cover_photo ? (
    <img
      src={`${import.meta.env.VITE_API_URL}/uploads/` + room.cover_photo}
      alt="Room"
      style={{ width: '64px', height: '48px', objectFit: 'cover', borderRadius: '4px' }}
    />
  ) : (
    'No photo'
  )}
</td>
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
              <td><StatusBadge status={room.status} /></td>
              <td>
  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
    <Link to={'/admin/rooms/' + room.id + '/photos'}>Photos</Link>
    <button onClick={() => handleEdit(room)}>Edit</button>
    <button onClick={() => handleDelete(room)}>Delete</button>
  </div>
</td>
            </tr>
          ))}
          {filteredRooms.length === 0 && (
            <tr>
              <td colSpan="9">No rooms found</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}