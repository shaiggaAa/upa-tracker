import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';

export default function ActivityLogs() {
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/logs`, {
        headers: { Authorization: 'Bearer ' + token },
      })
      .then((res) => setLogs(res.data))
      .catch(() => setError('Could not load logs'));
  }, []);

  return (
    <div>
      <h1>Activity Logs</h1>
      <Link to="/admin">Back to Dashboard</Link>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <table border="1" cellPadding="6">
        <thead>
          <tr>
            <th>Date</th>
            <th>User</th>
            <th>Action</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id}>
              <td>{new Date(log.created_at).toLocaleString()}</td>
              <td>{log.full_name || 'Unknown'}</td>
              <td>{log.action}</td>
              <td>{log.details}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}