const config = require('./config');
const logger = require('./utils/logger');
const { createPool, createConnection } = require('./config/database');
const { describeError } = require('./utils/errors');
const Database = require('./services/database');
const TtlCache = require('./services/cache');
const runner = require('./migrations/runner');
const createApp = require('./app');

async function main() {
  if (!config.db.password) {
    logger.error('Не задан DB_PASSWORD: создайте файл lab22/.env (см. .env.example)');
    process.exit(1);
  }

  const pool = createPool();
  try {
    await pool.query('SELECT 1');                 // быстрая проверка подключения
  } catch (err) {
    logger.error(`[${err.code || err.name}] ${describeError(err, config.db)}`);
    process.exit(1);
  }
  logger.info(`Пул MySQL создан (лимит: ${config.db.connectionLimit})`);

  const migrationConn = await createConnection({ multipleStatements: true });
  try {
    const applied = await runner.up(migrationConn);
    logger.info(`Миграции применены: ${applied.length}`);
  } finally {
    await migrationConn.end();
  }

  const database = new Database(pool);
  const cache = new TtlCache(config.cacheTtlMs);
  const app = createApp({ database, cache });

  const server = app.listen(config.server.port, () => {
    logger.info(`Koa-сервер запущен на порту ${config.server.port}`);
    logger.info(`Группа: ${config.group}`);
  });

  server.on('error', (err) => {
    logger.error(err.code === 'EADDRINUSE' ? `Порт ${config.server.port} занят` : err.message);
    process.exit(1);
  });

  process.on('SIGINT', () => {
    logger.info('Получен SIGINT, останавливаем сервер...');
    setTimeout(() => process.exit(1), 5000).unref();
    server.close(async () => {
      await database.close().catch(() => {});
      logger.info('Сервер и пул MySQL остановлены');
      process.exit(0);
    });
    if (server.closeIdleConnections) server.closeIdleConnections();
  });
}

main().catch((err) => {
  logger.error(`${err.code || err.name}: ${describeError(err, config.db)}`);
  process.exit(1);
});