import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';

export default function Register() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    accepted_terms: false,
  });
  const [error, setError] = useState('');
  const [showTerms, setShowTerms] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${import.meta.env.VITE_API_URL}/api/auth/register`, form);
      alert('Registered! You can now log in.');
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    }
  };

  const agreeToTerms = () => {
    setForm({ ...form, accepted_terms: true });
    setShowTerms(false);
  };

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <h2>Tenant Registration</h2>
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <input
          placeholder="Full name"
          required
          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
        />
        <input
          type="email"
          placeholder="Email"
          required
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          type="password"
          placeholder="Password"
          required
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <label>
          <input
            type="checkbox"
            checked={form.accepted_terms}
            onChange={(e) => setForm({ ...form, accepted_terms: e.target.checked })}
          />
          I agree to the{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); setShowTerms(true); }}>
            Terms and Conditions
          </a>
        </label>
        <button type="submit" disabled={!form.accepted_terms}>Register</button>
        <p>Already registered? <Link to="/login">Login</Link></p>
      </form>

      {showTerms && (
        <div
          style={{
            position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
            background: 'rgba(0,0,0,0.6)', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          <div
            style={{
              background: '#222', color: '#fff', padding: '20px',
              maxWidth: '500px', maxHeight: '80vh', overflowY: 'auto',
              borderRadius: '8px',
            }}
          >
            <h3>Terms and Conditions</h3>
            <ol>
              <li>You must provide accurate information when registering.</li>
              <li>Your account is for your personal use only. Do not share your password.</li>
              <li>Billing and payment records shown in this system are managed by the landlord or administrator.</li>
              <li>Your personal information is used only for boarding house management and will not be shared with outside parties.</li>
              <li>Your login and account activity are recorded for security purposes.</li>
              <li>The administrator may suspend accounts that misuse the system.</li>
            </ol>
            <button onClick={agreeToTerms}>I Agree</button>{' '}
            <button onClick={() => setShowTerms(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}