const bcrypt = require('bcrypt');
const db = require('./db');

(async () => {
  const hash = await bcrypt.hash('Admin123!', 10);
  await db.query(
    "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
    ['Landlord', 'admin@upatracker.com', hash]
  );
  console.log('Admin created!');
  process.exit();
})();