const config = require('./config');
const logger = require('./utils/logger');
const db = require('./db');
const createApp = require('./app');

async function main() {
  if (!config.db.password) {
    logger.error('Не задан DB_PASSWORD: создайте файл lab24/.env (см. .env.example)');
    process.exit(1);
  }
  try {
    await db.connect(config.db);
  } catch (err) {
    logger.error(`Не удалось подключиться к MySQL (${config.db.host}:${config.db.port}): [${err.code || err.name}] ${err.message}`);
    process.exit(1);
  }
  logger.info('MySQL подключена');

  const server = createApp().listen(config.port, () => {
    logger.info(`Коа-сервер на порту ${config.port}`);
    logger.info(`Группа: ${config.group}`);
  });

  server.on('error', (err) => {
    logger.error(err.code === 'EADDRINUSE' ? `Порт ${config.port} занят` : err.message);
    process.exit(1);
  });

  process.on('SIGINT', () => {
    logger.info('Получен SIGINT, останавливаем сервер...');
    setTimeout(() => process.exit(1), 5000).unref();
    server.close(async () => {
      await db.close().catch(() => {});
      logger.info('Сервер и пул MySQL закрыты');
      process.exit(0);
    });
    if (server.closeIdleConnections) server.closeIdleConnections();
  });
}

main();