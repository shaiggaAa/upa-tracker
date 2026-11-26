const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// ---------- Helpers ----------
const logActivity = async (userId, action, details = '') => {
  await db.query(
    'INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)',
    [userId, action, details]
  );
};

const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Not logged in' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
};

const requireRole = (role) => (req, res, next) => {
  if (req.user.role !== role) {
    return res.status(403).json({ message: 'Access denied' });
  }
  next();
};

// ---------- Login ----------
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
  const user = rows[0];

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    await logActivity(user ? user.id : null, 'LOGIN_FAILED', 'Email: ' + email);
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );

  await logActivity(user.id, 'LOGIN', 'Logged in as ' + user.role);

  res.json({
    token,
    user: { id: user.id, name: user.full_name, role: user.role },
  });
});

// ---------- Register ----------
app.post('/api/auth/register', async (req, res) => {
  const { full_name, email, password, accepted_terms } = req.body;

  if (!full_name || !email || !password) {
    return res.status(400).json({ message: 'All fields are required' });
  }
  if (!accepted_terms) {
    return res.status(400).json({ message: 'You must accept the Terms and Conditions' });
  }

  const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length) {
    return res.status(409).json({ message: 'Email already registered' });
  }

  const hash = await bcrypt.hash(password, 10);
  const [result] = await db.query(
    `INSERT INTO users (full_name, email, password_hash, role, accepted_terms, terms_accepted_at)
     VALUES (?, ?, ?, 'tenant', 1, NOW())`,
    [full_name, email, hash]
  );

  await logActivity(result.insertId, 'REGISTER', 'New tenant: ' + email);

  res.status(201).json({ message: 'Registered successfully' });
});

// ---------- Activity logs (admin only) ----------
app.get('/api/logs', verifyToken, requireRole('admin'), async (req, res) => {
  const [rows] = await db.query(
    `SELECT l.id, u.full_name, l.action, l.details, l.created_at
     FROM activity_logs l
     LEFT JOIN users u ON u.id = l.user_id
     ORDER BY l.created_at DESC
     LIMIT 200`
  );
  res.json(rows);
});
// ---------- Rooms (admin only) ----------
app.get('/api/rooms', verifyToken, requireRole('admin'), async (req, res) => {
  const [rows] = await db.query('SELECT * FROM rooms ORDER BY room_number');
  res.json(rows);
});

app.post('/api/rooms', verifyToken, requireRole('admin'), async (req, res) => {
  const { room_number, floor, description, monthly_rate, capacity, has_own_bathroom, status } = req.body;

  if (!room_number || monthly_rate === undefined || monthly_rate === '') {
    return res.status(400).json({ message: 'Room number and monthly rate are required' });
  }

  const [existing] = await db.query('SELECT id FROM rooms WHERE room_number = ?', [room_number]);
  if (existing.length) {
    return res.status(409).json({ message: 'Room number already exists' });
  }

  const [result] = await db.query(
    `INSERT INTO rooms (room_number, floor, description, monthly_rate, capacity, has_own_bathroom, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [room_number, floor || null, description || null, monthly_rate, capacity || 1, has_own_bathroom ? 1 : 0, status || 'vacant']
  );

  await logActivity(req.user.id, 'ROOM_ADDED', 'Room ' + room_number);
  res.status(201).json({ id: result.insertId, message: 'Room added' });
});

app.put('/api/rooms/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const { room_number, floor, description, monthly_rate, capacity, has_own_bathroom, status } = req.body;

  if (!room_number || monthly_rate === undefined || monthly_rate === '') {
    return res.status(400).json({ message: 'Room number and monthly rate are required' });
  }

  const [duplicate] = await db.query(
    'SELECT id FROM rooms WHERE room_number = ? AND id <> ?',
    [room_number, req.params.id]
  );
  if (duplicate.length) {
    return res.status(409).json({ message: 'Room number already exists' });
  }

  const [result] = await db.query(
    `UPDATE rooms SET room_number = ?, floor = ?, description = ?, monthly_rate = ?,
     capacity = ?, has_own_bathroom = ?, status = ? WHERE id = ?`,
    [room_number, floor || null, description || null, monthly_rate, capacity || 1, has_own_bathroom ? 1 : 0, status || 'vacant', req.params.id]
  );

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Room not found' });
  }

  await logActivity(req.user.id, 'ROOM_UPDATED', 'Room ' + room_number);
  res.json({ message: 'Room updated' });
});

app.delete('/api/rooms/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const [result] = await db.query('DELETE FROM rooms WHERE id = ?', [req.params.id]);

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Room not found' });
  }

  await logActivity(req.user.id, 'ROOM_DELETED', 'Room id ' + req.params.id);
  res.json({ message: 'Room deleted' });
});
// ---------- Tenants (admin only) ----------
app.get('/api/tenants', verifyToken, requireRole('admin'), async (req, res) => {
  const [rows] = await db.query(
    `SELECT t.*, r.room_number
     FROM tenants t
     LEFT JOIN rooms r ON r.id = t.room_id
     ORDER BY t.full_name`
  );
  res.json(rows);
});

app.post('/api/tenants', verifyToken, requireRole('admin'), async (req, res) => {
  const { full_name, contact_number, email, room_id, move_in_date, status } = req.body;

  if (!full_name) {
    return res.status(400).json({ message: 'Full name is required' });
  }

  const [result] = await db.query(
    `INSERT INTO tenants (full_name, contact_number, email, room_id, move_in_date, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [full_name, contact_number || null, email || null, room_id || null, move_in_date || null, status || 'active']
  );

  await logActivity(req.user.id, 'TENANT_ADDED', full_name);
  res.status(201).json({ id: result.insertId, message: 'Tenant added' });
});

app.put('/api/tenants/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const { full_name, contact_number, email, room_id, move_in_date, status } = req.body;

  if (!full_name) {
    return res.status(400).json({ message: 'Full name is required' });
  }

  const [result] = await db.query(
    `UPDATE tenants SET full_name = ?, contact_number = ?, email = ?, room_id = ?,
     move_in_date = ?, status = ? WHERE id = ?`,
    [full_name, contact_number || null, email || null, room_id || null, move_in_date || null, status || 'active', req.params.id]
  );

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Tenant not found' });
  }

  await logActivity(req.user.id, 'TENANT_UPDATED', full_name);
  res.json({ message: 'Tenant updated' });
});

app.delete('/api/tenants/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const [result] = await db.query('DELETE FROM tenants WHERE id = ?', [req.params.id]);

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Tenant not found' });
  }

  await logActivity(req.user.id, 'TENANT_DELETED', 'Tenant id ' + req.params.id);
  res.json({ message: 'Tenant deleted' });
});
// ---------- Bills (admin only) ----------
app.get('/api/bills', verifyToken, requireRole('admin'), async (req, res) => {
  const [rows] = await db.query(
    `SELECT *,
       CASE
         WHEN amount_paid >= total_amount THEN 'paid'
         WHEN due_date < CURDATE() THEN 'overdue'
         WHEN amount_paid > 0 THEN 'partial'
         ELSE 'unpaid'
       END AS status
     FROM (
       SELECT b.*, t.full_name, r.room_number,
         COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.bill_id = b.id), 0) AS amount_paid
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       LEFT JOIN rooms r ON r.id = b.room_id
     ) x
     ORDER BY billing_month DESC, full_name`
  );
  res.json(rows);
});

app.post('/api/bills', verifyToken, requireRole('admin'), async (req, res) => {
  const {
    tenant_id, billing_month, rent_amount, water_amount,
    electricity_amount, other_amount, other_description, due_date,
  } = req.body;

  if (!tenant_id || !billing_month || !due_date) {
    return res.status(400).json({ message: 'Tenant, billing month, and due date are required' });
  }

  const [tenantRows] = await db.query(
    `SELECT t.id, t.room_id, r.monthly_rate
     FROM tenants t LEFT JOIN rooms r ON r.id = t.room_id
     WHERE t.id = ?`,
    [tenant_id]
  );
  if (!tenantRows.length) {
    return res.status(404).json({ message: 'Tenant not found' });
  }
  const tenant = tenantRows[0];

  const month = billing_month.slice(0, 7) + '-01';

  const [existing] = await db.query(
    'SELECT id FROM bills WHERE tenant_id = ? AND billing_month = ?',
    [tenant_id, month]
  );
  if (existing.length) {
    return res.status(409).json({ message: 'This tenant already has a bill for that month' });
  }

  // If no rent is typed, use the room's monthly rate
  const rent = rent_amount !== undefined && rent_amount !== ''
    ? Number(rent_amount)
    : Number(tenant.monthly_rate || 0);
  const water = Number(water_amount || 0);
  const electricity = Number(electricity_amount || 0);
  const other = Number(other_amount || 0);
  const total = rent + water + electricity + other;

  const [result] = await db.query(
    `INSERT INTO bills (tenant_id, room_id, billing_month, rent_amount, water_amount,
       electricity_amount, other_amount, other_description, total_amount, due_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [tenant_id, tenant.room_id, month, rent, water, electricity, other,
     other_description || null, total, due_date]
  );

  await logActivity(req.user.id, 'BILL_CREATED', 'Tenant id ' + tenant_id + ', month ' + month);
  res.status(201).json({ id: result.insertId, message: 'Bill created' });
});

app.put('/api/bills/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const {
    rent_amount, water_amount, electricity_amount,
    other_amount, other_description, due_date,
  } = req.body;

  if (!due_date) {
    return res.status(400).json({ message: 'Due date is required' });
  }

  const rent = Number(rent_amount || 0);
  const water = Number(water_amount || 0);
  const electricity = Number(electricity_amount || 0);
  const other = Number(other_amount || 0);
  const total = rent + water + electricity + other;

  const [result] = await db.query(
    `UPDATE bills SET rent_amount = ?, water_amount = ?, electricity_amount = ?,
       other_amount = ?, other_description = ?, total_amount = ?, due_date = ?
     WHERE id = ?`,
    [rent, water, electricity, other, other_description || null, total, due_date, req.params.id]
  );

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Bill not found' });
  }

  await logActivity(req.user.id, 'BILL_UPDATED', 'Bill id ' + req.params.id);
  res.json({ message: 'Bill updated' });
});

app.delete('/api/bills/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const [result] = await db.query('DELETE FROM bills WHERE id = ?', [req.params.id]);

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Bill not found' });
  }

  await logActivity(req.user.id, 'BILL_DELETED', 'Bill id ' + req.params.id);
  res.json({ message: 'Bill deleted' });
});

// ---------- Payments (admin only) ----------
app.get('/api/bills/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const [rows] = await db.query(
    `SELECT *,
       CASE
         WHEN amount_paid >= total_amount THEN 'paid'
         WHEN due_date < CURDATE() THEN 'overdue'
         WHEN amount_paid > 0 THEN 'partial'
         ELSE 'unpaid'
       END AS status
     FROM (
       SELECT b.*, t.full_name, r.room_number,
         COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.bill_id = b.id), 0) AS amount_paid
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       LEFT JOIN rooms r ON r.id = b.room_id
       WHERE b.id = ?
     ) x`,
    [req.params.id]
  );
  if (!rows.length) {
    return res.status(404).json({ message: 'Bill not found' });
  }
  res.json(rows[0]);
});

app.get('/api/bills/:id/payments', verifyToken, requireRole('admin'), async (req, res) => {
  const [rows] = await db.query(
    'SELECT * FROM payments WHERE bill_id = ? ORDER BY payment_date DESC, id DESC',
    [req.params.id]
  );
  res.json(rows);
});

app.post('/api/bills/:id/payments', verifyToken, requireRole('admin'), async (req, res) => {
  const { amount, payment_date, method, reference_no } = req.body;
  const payAmount = Number(amount);

  if (!payAmount || payAmount <= 0 || !payment_date) {
    return res.status(400).json({ message: 'A valid amount and payment date are required' });
  }

  const [bills] = await db.query('SELECT total_amount FROM bills WHERE id = ?', [req.params.id]);
  if (!bills.length) {
    return res.status(404).json({ message: 'Bill not found' });
  }

  const [sum] = await db.query(
    'SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE bill_id = ?',
    [req.params.id]
  );
  const balance = Number(bills[0].total_amount) - Number(sum[0].paid);

  if (balance <= 0) {
    return res.status(400).json({ message: 'This bill is already fully paid' });
  }
  if (payAmount > balance + 0.001) {
    return res.status(400).json({
      message: 'Payment is more than the remaining balance (' + balance.toFixed(2) + ')',
    });
  }

  await db.query(
    `INSERT INTO payments (bill_id, amount, payment_date, method, reference_no)
     VALUES (?, ?, ?, ?, ?)`,
    [req.params.id, payAmount, payment_date, method || 'cash', reference_no || null]
  );

  await logActivity(req.user.id, 'PAYMENT_RECORDED', 'Bill id ' + req.params.id + ', amount ' + payAmount);
  res.status(201).json({ message: 'Payment recorded' });
});

app.delete('/api/payments/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const [result] = await db.query('DELETE FROM payments WHERE id = ?', [req.params.id]);

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Payment not found' });
  }

  await logActivity(req.user.id, 'PAYMENT_DELETED', 'Payment id ' + req.params.id);
  res.json({ message: 'Payment deleted' });
});

app.listen(process.env.PORT, () => {
  console.log('Server running on port ' + process.env.PORT);
});