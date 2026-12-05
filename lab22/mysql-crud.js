const config = require('./src/config');
const { createPool } = require('./src/config/database');
const { describeError } = require('./src/utils/errors');

const GROUP = config.group;
const fmt = (v) => (v === null || v === undefined ? '—' : Number(v).toFixed(2));
const section = (title) => console.log(`\n=== ${title} ===`);
const printStudent = (s) =>
  console.log(`  id=${s.id}, name=${s.name}, group=${s.group_name}, grade=${fmt(s.grade)}`);

async function createTable(pool) {
  section('Создание таблицы');
  await pool.query('DROP TABLE IF EXISTS students');     // скрипт пересоздаёт таблицу
  await pool.query(`CREATE TABLE students (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    group_name VARCHAR(20) NOT NULL,
    course INT NOT NULL,
    grade DECIMAL(3,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  console.log('✔ Таблица students создана');
}

async function insertDemo(pool) {
  section('INSERT');
  const [one] = await pool.query(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
    ['Иван', GROUP, 2, 4.5]
  );
  console.log(`✔ Вставлен студент: id=${one.insertId}, affectedRows=${one.affectedRows}`);

  const [many] = await pool.query(
    'INSERT INTO students (name, group_name, course, grade) VALUES ?',
    [[
      ['Мария', GROUP, 2, 3.8],
      ['Петр', GROUP, 3, 4.2],
      ['Анна', GROUP, 1, 4.7],
    ]]
  );
  console.log(`✔ Вставлено 3 студента: affectedRows=${many.affectedRows}`);
}

async function selectDemo(pool) {
  section('SELECT');
  const [all] = await pool.query('SELECT id, name, group_name, grade FROM students ORDER BY id');
  console.log('Все студенты:');
  all.forEach(printStudent);

  const [filtered] = await pool.query(
    'SELECT id, name, grade FROM students WHERE group_name = ? ORDER BY grade DESC',
    [GROUP]
  );
  console.log(`\nСтуденты группы ${GROUP} (сортировка по grade):`);
  filtered.forEach((s) => console.log(`  id=${s.id}, name=${s.name}, grade=${fmt(s.grade)}`));

  const [page] = await pool.query('SELECT id, name FROM students ORDER BY id LIMIT ? OFFSET ?', [2, 1]);
  console.log('\nПагинация (LIMIT 2 OFFSET 1):');
  page.forEach((s) => console.log(`  id=${s.id}, name=${s.name}`));
}

async function updateDemo(pool) {
  section('UPDATE');
  const sql = 'UPDATE students SET grade = ? WHERE id = ?';
  const [first] = await pool.query(sql, [4.9, 1]);
  console.log(`✔ Обновлён студент id=1: affectedRows=${first.affectedRows}, changedRows=${first.changedRows}`);
  const [second] = await pool.query(sql, [4.9, 1]);            // то же значение
  console.log(`✔ Повторное обновление: affectedRows=${second.affectedRows}, changedRows=${second.changedRows}`);
}

async function deleteDemo(pool) {
  section('DELETE');
  const [byId] = await pool.query('DELETE FROM students WHERE id = ?', [1]);
  console.log(`✔ Удалён студент id=1: affectedRows=${byId.affectedRows}`);

  // массовое удаление показываем на временных записях отдельной группы
  await pool.query('INSERT INTO students (name, group_name, course, grade) VALUES ?', [[
    ['Временный А', 'ББМО-99-99', 1, null],
    ['Временный Б', 'ББМО-99-99', 1, null],
  ]]);
  const [byGroup] = await pool.query('DELETE FROM students WHERE group_name = ?', ['ББМО-99-99']);
  console.log(`✔ Удалены все студенты группы ББМО-99-99: affectedRows=${byGroup.affectedRows}`);
}

async function injectionDemo(pool) {
  section('Защита от SQL-инъекции');
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM students');

  const attack1 = "' OR '1'='1";
  console.log(`Попытка инъекции №1: "${attack1}"`);
  const [leak] = await pool.query(`SELECT id, name FROM students WHERE name = '${attack1}'`);   // конкатенация
  console.log(`✖ Конкатенация: запрос вернул ${leak.length} из ${total} записей (утечка данных)`);
  const [safe1] = await pool.query('SELECT id, name FROM students WHERE name = ?', [attack1]);
  console.log(`✔ Параметризованный запрос безопасен: найдено ${safe1.length} записей`);

  const attack2 = "'; DROP TABLE students; --";
  console.log(`\nПопытка инъекции №2: "${attack2}"`);
  const unsafe = `SELECT id FROM students WHERE name = '${attack2}'`;
  console.log(`SQL при конкатенации: ${unsafe}`);
  try {
    await pool.query(unsafe);
  } catch (err) {
    console.log(`✔ Составной запрос отклонён сервером (${err.code}): multipleStatements выключен`);
  }
  await pool.query('SELECT id FROM students WHERE name = ?', [attack2]);
  const [[{ after }]] = await pool.query('SELECT COUNT(*) AS after FROM students');
  console.log(`✔ Параметризованный запрос безопасен: таблица на месте, записей: ${after}`);
  console.log('✖ При включённом multipleStatements конкатенация привела бы к удалению таблицы');
}

async function main() {
  if (!config.db.password) {
    console.error('✖ Не задан DB_PASSWORD: создайте файл lab22/.env');
    process.exit(1);
  }
  const pool = createPool();
  try {
    await createTable(pool);
    await insertDemo(pool);
    await selectDemo(pool);
    await updateDemo(pool);
    await deleteDemo(pool);
    await injectionDemo(pool);
  } catch (err) {
    console.error(`\n✖ [${err.code || err.name}] ${describeError(err, config.db)}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();