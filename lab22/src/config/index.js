const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const toInt = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
};

module.exports = {
  group: 'ББМО-01-23',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: toInt(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'student',
    password: process.env.DB_PASSWORD,          // пароль только из .env, без значения по умолчанию
    database: process.env.DB_NAME || 'bbmo_01_23',
    connectionLimit: toInt(process.env.DB_POOL_LIMIT, 10),
  },
  server: {
    port: toInt(process.env.PORT, 3000),
    maxBodyBytes: toInt(process.env.MAX_BODY_BYTES, 1024 * 1024),   // 1 МБ
  },
  cacheTtlMs: 60 * 1000,
};