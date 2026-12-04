const { createPool } = require('./src/config/database');
const { seedStudents } = require('./src/utils/seed');
const { describeError } = require('./src/utils/errors');
const config = require('./src/config');

(async () => {
  const pool = createPool();
  try {
    const count = await seedStudents(pool, 100);
    console.log(`✔ Таблица students заполнена: ${count} записей`);
  } catch (err) {
    console.error(`✖ [${err.code || err.name}] ${describeError(err, config.db)}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();