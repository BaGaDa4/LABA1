const bcrypt = require('bcryptjs');
const config = require('../src/config');
const db = require('../src/db');

async function main() {
  const pool = await db.connect(config.db);
  const hash = await bcrypt.hash('Admin12345', 10);
  await pool.query(
    `INSERT INTO users (name, email, group_name, password, role) VALUES (?, ?, ?, ?, 'admin')
     ON DUPLICATE KEY UPDATE password = VALUES(password), role = 'admin'`,
    ['Администратор', 'admin@example.com', 'ББМО-01-23', hash]
  );
  console.log('✔ Админ готов: admin@example.com / Admin12345');
  await db.close();
}

main().catch((err) => {
  console.error(`✖ [${err.code || err.name}] ${err.message}`);
  process.exit(1);
});