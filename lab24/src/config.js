require('dotenv').config();

function secret(name) {
  const value = process.env[name];
  if (!value || value.length < 16) throw new Error(`Задайте ${name} в .env (минимум 16 символов)`);
  return value;
}

const group = 'ББМО-01-23';

module.exports = {
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'student',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'bbmo_01_23',
  },
  port: Number(process.env.PORT) || 3000,
  group,
  // Node не принимает не-latin1 символы в заголовках: отдаём UTF-8 байты как latin1
  groupHeader: Buffer.from(group, 'utf8').toString('latin1'),
  maxBodyBytes: 1024 * 1024,
  jwt: {
    secret: secret('JWT_SECRET'),                 // секреты только из .env
    refreshSecret: secret('JWT_REFRESH_SECRET'),
    accessTtl: 15 * 60,                           // 15 минут
    refreshTtl: 7 * 24 * 3600,                    // 7 дней
  },
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173')
    .split(',').map((s) => s.trim()).filter(Boolean),
  rateLimit: {
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60 * 1000,
    max: Number(process.env.RATE_LIMIT_MAX) || 100,
  },
};