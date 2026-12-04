const config = require('./src/config');
const { createConnection, createPool } = require('./src/config/database');
const { describeError } = require('./src/utils/errors');

const INFO_SQL = 'SELECT VERSION() AS version, DATABASE() AS db, CURRENT_USER() AS user';

async function singleConnection() {
  console.log('=== Одиночное соединение ===');
  const connection = await createConnection();             // одно TCP-соединение
  console.log('✔ Подключение установлено');
  try {
    const [[info]] = await connection.query(INFO_SQL);
    console.log(`Версия MySQL: ${info.version}`);
    console.log(`Текущая БД: ${info.db}`);
    console.log(`Пользователь: ${info.user}`);
  } finally {
    await connection.end();                                // закрываем после выполнения
    console.log('✖ Соединение закрыто');
  }
}

async function connectionPool() {
  console.log('\n=== Пул соединений ===');
  const pool = createPool();
  console.log(`✔ Пул создан (лимит: ${config.db.connectionLimit})`);
  try {
    const [[info]] = await pool.query(INFO_SQL);           // соединение вернётся в пул автоматически
    console.log(`Версия MySQL: ${info.version}`);
    console.log(`Текущая БД: ${info.db}`);

    // 10 параллельных запросов заставляют пул открыть все соединения
    await Promise.all(
      Array.from({ length: config.db.connectionLimit }, () => pool.query('SELECT SLEEP(0.3)'))
    );
    const open = pool.pool._allConnections ? pool.pool._allConnections.length : 'н/д';
    console.log(`Соединений в пуле: ${open}`);
    console.log('✔ Пул готов к работе');
  } finally {
    await pool.end();                                      // в скрипте закрываем пул при выходе
  }
}

async function main() {
  if (!config.db.password) {
    console.error('✖ Не задан DB_PASSWORD: создайте файл lab22/.env (см. .env.example)');
    process.exit(1);
  }
  try {
    await singleConnection();
    await connectionPool();
  } catch (err) {
    console.error(`\n✖ [${err.code || err.name}] ${describeError(err, config.db)}`);
    process.exitCode = 1;
  }
}

main();