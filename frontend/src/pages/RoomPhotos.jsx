import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';

const API = `${import.meta.env.VITE_API_URL}/api`;
const UPLOADS = `${import.meta.env.VITE_API_URL}/uploads/`;

export default function RoomPhotos() {
  const { id } = useParams();
  const [room, setRoom] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  const authHeader = () => ({
    headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
  });

  const loadData = async () => {
    try {
      const [roomRes, photoRes] = await Promise.all([
        axios.get(API + '/rooms', authHeader()),
        axios.get(API + '/rooms/' + id + '/photos', authHeader()),
      ]);
      setRoom(roomRes.data.find((r) => String(r.id) === String(id)) || null);
      setPhotos(photoRes.data);
    } catch {
      setError('Could not load photos');
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleUpload = async (e) => {
    e.preventDefault();
    setError('');
    if (!files.length) {
      setError('Please choose at least one photo');
      return;
    }

    const formData = new FormData();
    files.forEach((f) => formData.append('photos', f));

    setUploading(true);
    try {
      await axios.post(API + '/rooms/' + id + '/photos', formData, authHeader());
      setFiles([]);
      e.target.reset();
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed');
    }
    setUploading(false);
  };

  const handleDelete = async (photo) => {
    if (!window.confirm('Delete this photo?')) return;
    try {
      await axios.delete(API + '/photos/' + photo.id, authHeader());
      loadData();
    } catch {
      setError('Could not delete photo');
    }
  };

  return (
    <div>
      <h1>Room {room ? room.room_number : ''} Photos</h1>
      <Link to="/admin/rooms">Back to Rooms</Link>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      <h3>Upload Photos</h3>
      <form onSubmit={handleUpload}>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => setFiles(Array.from(e.target.files))}
        />
        <button type="submit" disabled={uploading}>
          {uploading ? 'Uploading...' : 'Upload'}
        </button>
        <span style={{ fontSize: '13px', opacity: 0.8 }}>
          JPG, PNG, or WEBP. Up to 5 photos at a time, 5MB each.
        </span>
      </form>

      <h3>Current Photos ({photos.length})</h3>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
        {photos.map((p) => (
          <div
            key={p.id}
            style={{
              background: '#fff',
              padding: '8px',
              borderRadius: '8px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            }}
          >
            <img
              src={UPLOADS + p.filename}
              alt="Room"
              style={{ width: '220px', height: '160px', objectFit: 'cover', borderRadius: '6px' }}
            />
            <div style={{ marginTop: '6px' }}>
              <button onClick={() => handleDelete(p)} style={{ background: '#dc2626' }}>
                Delete
              </button>
            </div>
          </div>
        ))}
        {photos.length === 0 && <p>No photos yet.</p>}
      </div>
    </div>
  );
}