import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

const peso = (n) =>
  Number(n).toLocaleString('en-PH', { style: 'currency', currency: 'PHP' });

const formatDate = (d) =>
  new Date(d.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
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

const row = { display: 'flex', justifyContent: 'space-between', padding: '6px 0' };

export default function Receipt() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/payments/` + id + '/receipt', {
        headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
      })
      .then((res) => setReceipt(res.data))
      .catch(() => setError('Could not load receipt'));
  }, [id]);

  const balance = receipt
    ? Math.max(Number(receipt.total_amount) - Number(receipt.bill_paid), 0)
    : 0;

  return (
    <div style={{ maxWidth: '480px', margin: '40px auto', padding: '0 16px' }}>
      <div className="no-print" style={{ marginBottom: '16px' }}>
        <button onClick={() => navigate(-1)}>Back</button>{' '}
        <button onClick={() => window.print()} disabled={!receipt}>
          Print
        </button>
      </div>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {receipt && (
        <div
          style={{
            background: '#fff',
            padding: '28px',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
          }}
        >
          <h2 style={{ textAlign: 'center', margin: 0 }}>Upa Tracker</h2>
          <p style={{ textAlign: 'center', margin: '4px 0 20px' }}>Payment Receipt</p>

          <div style={row}>
            <span>Receipt no.</span>
            <strong>{String(receipt.id).padStart(5, '0')}</strong>
          </div>
          <div style={row}>
            <span>Date paid</span>
            <strong>{formatDate(receipt.payment_date)}</strong>
          </div>
          <div style={row}>
            <span>Received from</span>
            <strong>{receipt.full_name}</strong>
          </div>
          <div style={row}>
            <span>Room</span>
            <strong>{receipt.room_number || 'None'}</strong>
          </div>
          <div style={row}>
            <span>Payment for</span>
            <strong>{formatMonth(receipt.billing_month)}</strong>
          </div>
          <div style={row}>
            <span>Method</span>
            <strong>{methodLabels[receipt.method]}</strong>
          </div>
          {receipt.reference_no && (
            <div style={row}>
              <span>Reference no.</span>
              <strong>{receipt.reference_no}</strong>
            </div>
          )}

          <hr />
          <div style={{ ...row, fontSize: '20px' }}>
            <span>Amount paid</span>
            <strong>{peso(receipt.amount)}</strong>
          </div>
          <hr />

          <div style={row}>
            <span>Bill total</span>
            <span>{peso(receipt.total_amount)}</span>
          </div>
          <div style={row}>
            <span>Total paid so far</span>
            <span>{peso(receipt.bill_paid)}</span>
          </div>
          <div style={row}>
            <span>Remaining balance</span>
            <strong>{peso(balance)}</strong>
          </div>

          <p style={{ textAlign: 'center', marginTop: '24px', fontSize: '13px' }}>
            Thank you for your payment.
          </p>
        </div>
      )}
    </div>
  );
}