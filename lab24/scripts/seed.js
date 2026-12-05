const config = require('../src/config');
const db = require('../src/db');

const FIRST = ['Иван', 'Мария', 'Пётр', 'Анна', 'Алексей', 'Ольга', 'Дмитрий', 'Екатерина', 'Сергей', 'Наталья'];
const LAST = ['Иванов', 'Петров', 'Сидоров', 'Смирнов', 'Кузнецов', 'Попов', 'Васильев', 'Новиков', 'Фёдоров', 'Морозов'];

function makeUsers(count) {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => [
    `${FIRST[i % 10]} ${LAST[Math.floor(i / 10) % 10]}`,
    `student${i + 1}@example.com`,
    i < 40 ? 'ББМО-01-23' : i < 75 ? 'ББМО-02-23' : 'ББМО-03-23',
    17 + ((i * 5) % 9),
    ((i * 7 + 3) % 4) + 1,
    new Date(now - (count - i) * 3600 * 1000),
  ]);
}

async function main() {
  const pool = await db.connect(config.db);
  await pool.query('TRUNCATE TABLE users');
    await pool.query('TRUNCATE TABLE refresh_tokens');
  const [result] = await pool.query(
    'INSERT INTO users (name, email, group_name, age, course, created_at) VALUES ?',
    [makeUsers(100)]
  );
  console.log(`✔ Добавлено пользователей: ${result.affectedRows} (БД ${config.db.database})`);
  await db.close();
}

main().catch((err) => {
  console.error(`✖ [${err.code || err.name}] ${err.message}`);
  process.exit(1);
});