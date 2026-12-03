const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const db = require('./db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

// ---------- Photo uploads ----------
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
app.use('/uploads', express.static(uploadDir));

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
      const unique = Date.now() + '-' + Math.round(Math.random() * 1e6);
      cb(null, unique + path.extname(file.originalname).toLowerCase());
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, or WEBP images are allowed'));
    }
  },
});

// ---------- Helpers ----------
const logActivity = async (userId, action, details = '') => {
  await db.query(
    'INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)',
    [userId, action, details]
  );
};

// Updates every room's status based on its active tenants (skips maintenance)
const syncRoomStatuses = async () => {
  await db.query(
    `UPDATE rooms r
     SET r.status = IF(
       (SELECT COUNT(*) FROM tenants t WHERE t.room_id = r.id AND t.status = 'active') > 0,
       'occupied', 'vacant')
     WHERE r.status <> 'maintenance'`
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
  const [rows] = await db.query(
    `SELECT r.*,
       (SELECT filename FROM room_photos WHERE room_id = r.id ORDER BY id LIMIT 1) AS cover_photo
     FROM rooms r
     ORDER BY r.room_number`
  );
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
  await syncRoomStatuses();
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
  await syncRoomStatuses();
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
  await syncRoomStatuses();
  res.json({ message: 'Tenant updated' });
});

app.delete('/api/tenants/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const [result] = await db.query('DELETE FROM tenants WHERE id = ?', [req.params.id]);

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Tenant not found' });
  }

  await logActivity(req.user.id, 'TENANT_DELETED', 'Tenant id ' + req.params.id);
  await syncRoomStatuses();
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

// ---------- Tenant portal (tenant only) ----------
app.get('/api/my/account', verifyToken, requireRole('tenant'), async (req, res) => {
  // 1. Find the tenant record linked to this login
  let [rows] = await db.query('SELECT * FROM tenants WHERE user_id = ?', [req.user.id]);

  // 2. If not linked yet, try to link by matching email
  if (!rows.length) {
    const [users] = await db.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    const [match] = await db.query(
      'SELECT * FROM tenants WHERE LOWER(email) = LOWER(?) AND user_id IS NULL',
      [users[0].email]
    );
    if (match.length) {
      await db.query('UPDATE tenants SET user_id = ? WHERE id = ?', [req.user.id, match[0].id]);
      rows = match;
    }
  }

  if (!rows.length) {
    return res.json({ linked: false });
  }
  const tenant = rows[0];

  const [rooms] = await db.query(
  `SELECT room_number, monthly_rate,
     (SELECT filename FROM room_photos WHERE room_id = rooms.id ORDER BY id LIMIT 1) AS cover_photo
   FROM rooms WHERE id = ?`,
  [tenant.room_id]
);

  const [bills] = await db.query(
    `SELECT *,
       CASE
         WHEN amount_paid >= total_amount THEN 'paid'
         WHEN due_date < CURDATE() THEN 'overdue'
         WHEN amount_paid > 0 THEN 'partial'
         ELSE 'unpaid'
       END AS status
     FROM (
       SELECT b.*,
         COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.bill_id = b.id), 0) AS amount_paid
       FROM bills b
       WHERE b.tenant_id = ?
     ) x
     ORDER BY billing_month DESC`,
    [tenant.id]
  );

  const [payments] = await db.query(
    `SELECT p.*, b.billing_month
     FROM payments p
     JOIN bills b ON b.id = p.bill_id
     WHERE b.tenant_id = ?
     ORDER BY p.payment_date DESC, p.id DESC`,
    [tenant.id]
  );

  res.json({
    linked: true,
    tenant: {
      full_name: tenant.full_name,
      room_number: rooms.length ? rooms[0].room_number : null,
      room_photo: rooms.length ? rooms[0].cover_photo : null,
      move_in_date: tenant.move_in_date,
    },
    bills,
    payments,
  });
});
// ---------- Dashboard (admin only) ----------
app.get('/api/dashboard', verifyToken, requireRole('admin'), async (req, res) => {
  const [roomStats] = await db.query(
    `SELECT COUNT(*) AS total,
       COALESCE(SUM(status = 'vacant'), 0) AS vacant,
       COALESCE(SUM(status = 'occupied'), 0) AS occupied,
       COALESCE(SUM(status = 'maintenance'), 0) AS maintenance
     FROM rooms`
  );

  const [tenantStats] = await db.query(
    "SELECT COUNT(*) AS active FROM tenants WHERE status = 'active'"
  );

  const [paymentStats] = await db.query(
    `SELECT COALESCE(SUM(amount), 0) AS total_collected,
       COALESCE(SUM(CASE WHEN DATE_FORMAT(payment_date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')
                         THEN amount END), 0) AS collected_this_month
     FROM payments`
  );

  const [unpaidStats] = await db.query(
    `SELECT COALESCE(SUM(GREATEST(total_amount - amount_paid, 0)), 0) AS total_unpaid
     FROM (
       SELECT b.total_amount,
         COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.bill_id = b.id), 0) AS amount_paid
       FROM bills b
     ) x`
  );

  const [overdueBills] = await db.query(
    `SELECT * FROM (
       SELECT b.id, b.tenant_id, b.billing_month, b.total_amount, b.due_date,
         t.full_name, r.room_number,
         COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.bill_id = b.id), 0) AS amount_paid
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       LEFT JOIN rooms r ON r.id = b.room_id
     ) x
     WHERE due_date < CURDATE() AND amount_paid < total_amount
     ORDER BY due_date`
  );
   
   const [dueSoonBills] = await db.query(
    `SELECT *, DATEDIFF(due_date, CURDATE()) AS days_left FROM (
       SELECT b.id, b.tenant_id, b.billing_month, b.total_amount, b.due_date,
         t.full_name, r.room_number,
         COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.bill_id = b.id), 0) AS amount_paid
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       LEFT JOIN rooms r ON r.id = b.room_id
     ) x
     WHERE due_date >= CURDATE()
       AND due_date <= DATE_ADD(CURDATE(), INTERVAL 7 DAY)
       AND amount_paid < total_amount
     ORDER BY due_date`
  );

  const [recentPayments] = await db.query(
    `SELECT p.id, p.amount, p.payment_date, p.method, t.full_name
     FROM payments p
     JOIN bills b ON b.id = p.bill_id
     JOIN tenants t ON t.id = b.tenant_id
     ORDER BY p.payment_date DESC, p.id DESC
     LIMIT 5`
  );

  const rooms = roomStats[0];
  const totalRooms = Number(rooms.total);
  const occupied = Number(rooms.occupied);

  res.json({
    rooms: {
      total: totalRooms,
      vacant: Number(rooms.vacant),
      occupied,
      maintenance: Number(rooms.maintenance),
      occupancy_rate: totalRooms ? Math.round((occupied / totalRooms) * 100) : 0,
    },
    active_tenants: Number(tenantStats[0].active),
    total_collected: Number(paymentStats[0].total_collected),
    collected_this_month: Number(paymentStats[0].collected_this_month),
    total_unpaid: Number(unpaidStats[0].total_unpaid),
    overdue_bills: overdueBills,
    overdue_tenants: new Set(overdueBills.map((b) => b.tenant_id)).size,
    due_soon_bills: dueSoonBills,
    recent_payments: recentPayments,
  });
});

// ---------- Receipts (admin sees any, tenant sees only their own) ----------
app.get('/api/payments/:id/receipt', verifyToken, async (req, res) => {
  const [rows] = await db.query(
    `SELECT p.id, p.amount, p.payment_date, p.method, p.reference_no,
       b.id AS bill_id, b.billing_month, b.total_amount,
       t.full_name, t.user_id, r.room_number,
       COALESCE((SELECT SUM(p2.amount) FROM payments p2 WHERE p2.bill_id = b.id), 0) AS bill_paid
     FROM payments p
     JOIN bills b ON b.id = p.bill_id
     JOIN tenants t ON t.id = b.tenant_id
     LEFT JOIN rooms r ON r.id = b.room_id
     WHERE p.id = ?`,
    [req.params.id]
  );

  if (!rows.length) {
    return res.status(404).json({ message: 'Receipt not found' });
  }

  const receipt = rows[0];

  // A tenant may only open receipts that belong to them
  if (req.user.role === 'tenant' && receipt.user_id !== req.user.id) {
    return res.status(403).json({ message: 'Access denied' });
  }

  delete receipt.user_id;
  res.json(receipt);
});

// ---------- Generate bills for all active tenants (admin only) ----------
app.post('/api/bills/generate-all', verifyToken, requireRole('admin'), async (req, res) => {
  const { billing_month, due_date } = req.body;

  if (!billing_month || !due_date) {
    return res.status(400).json({ message: 'Billing month and due date are required' });
  }

  const month = billing_month.slice(0, 7) + '-01';

  const [tenants] = await db.query(
    `SELECT t.id, t.room_id, r.monthly_rate
     FROM tenants t
     LEFT JOIN rooms r ON r.id = t.room_id
     WHERE t.status = 'active'`
  );

  let created = 0;
  let alreadyBilled = 0;
  let noRoom = 0;

  for (const t of tenants) {
    if (!t.room_id) {
      noRoom++;
      continue;
    }

    const [existing] = await db.query(
      'SELECT id FROM bills WHERE tenant_id = ? AND billing_month = ?',
      [t.id, month]
    );
    if (existing.length) {
      alreadyBilled++;
      continue;
    }

    const rent = Number(t.monthly_rate);
    await db.query(
      `INSERT INTO bills (tenant_id, room_id, billing_month, rent_amount, water_amount,
         electricity_amount, other_amount, total_amount, due_date)
       VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)`,
      [t.id, t.room_id, month, rent, rent, due_date]
    );
    created++;
  }

  await logActivity(req.user.id, 'BILLS_GENERATED', month + ': ' + created + ' created');
  res.json({ created, alreadyBilled, noRoom });
});

// ---------- Room photos (admin only) ----------
app.get('/api/rooms/:id/photos', verifyToken, requireRole('admin'), async (req, res) => {
  const [rows] = await db.query(
    'SELECT * FROM room_photos WHERE room_id = ? ORDER BY id',
    [req.params.id]
  );
  res.json(rows);
});

app.post('/api/rooms/:id/photos', verifyToken, requireRole('admin'), (req, res) => {
  upload.array('photos', 5)(req, res, async (err) => {
    if (err) {
      const message =
        err.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 5MB or less' : err.message;
      return res.status(400).json({ message });
    }

    const files = req.files || [];
    if (!files.length) {
      return res.status(400).json({ message: 'Please choose at least one photo' });
    }

    const [rooms] = await db.query('SELECT room_number FROM rooms WHERE id = ?', [req.params.id]);
    if (!rooms.length) {
      files.forEach((f) => fs.unlink(f.path, () => {}));
      return res.status(404).json({ message: 'Room not found' });
    }

    for (const f of files) {
      await db.query('INSERT INTO room_photos (room_id, filename) VALUES (?, ?)', [
        req.params.id,
        f.filename,
      ]);
    }

    await logActivity(
      req.user.id,
      'PHOTO_UPLOADED',
      'Room ' + rooms[0].room_number + ': ' + files.length + ' photo(s)'
    );
    res.status(201).json({ message: 'Photos uploaded' });
  });
});

app.delete('/api/photos/:id', verifyToken, requireRole('admin'), async (req, res) => {
  const [rows] = await db.query('SELECT filename FROM room_photos WHERE id = ?', [req.params.id]);
  if (!rows.length) {
    return res.status(404).json({ message: 'Photo not found' });
  }

  await db.query('DELETE FROM room_photos WHERE id = ?', [req.params.id]);
  fs.unlink(path.join(uploadDir, rows[0].filename), () => {});

  await logActivity(req.user.id, 'PHOTO_DELETED', 'Photo id ' + req.params.id);
  res.json({ message: 'Photo deleted' });
});

app.listen(process.env.PORT, async () => {
  await syncRoomStatuses();
  console.log('Server running on port ' + process.env.PORT);
});