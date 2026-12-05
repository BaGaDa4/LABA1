const mysql = require('mysql2/promise');

let pool = null;

const USERS_DDL = `CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  group_name VARCHAR(20) NOT NULL,
  age TINYINT UNSIGNED NULL,
  course TINYINT UNSIGNED NULL,
  password VARCHAR(100) NULL,
  role ENUM('user','admin','moderator') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY email_unique (email),
  KEY group_course (group_name, course),
  FULLTEXT KEY users_ft (name, email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

const REFRESH_DDL = `CREATE TABLE IF NOT EXISTS refresh_tokens (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY token_hash_uq (token_hash),
  KEY user_idx (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

// Пул создаётся один раз при старте
async function connect(cfg) {
  pool = mysql.createPool({
    ...cfg,
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
    decimalNumbers: true,
    connectTimeout: 5000,
  });
  await pool.query('SELECT 1');
  await pool.query(USERS_DDL);
  const [cols] = await pool.query("SHOW COLUMNS FROM users LIKE 'role'");
  if (cols.length === 0) {                           // таблица создана до задания 4
    await pool.query("ALTER TABLE users ADD COLUMN role ENUM('user','admin','moderator') NOT NULL DEFAULT 'user' AFTER password");
  }
  await pool.query(REFRESH_DDL);
  return pool;
}

function getDb() {
  if (!pool) throw new Error('База данных не инициализирована');
  return pool;
}

async function close() {
  if (pool) await pool.end();
  pool = null;
}

module.exports = { connect, getDb, close };