const { STUDENTS_DDL } = require('./schema');

const FIRST_NAMES = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Елена', 'Дмитрий', 'Ольга', 'Сергей', 'Наталья'];
const LAST_NAMES = ['Иванов', 'Петров', 'Сидоров', 'Смирнов', 'Кузнецов', 'Попов', 'Волков', 'Соколов', 'Лебедев', 'Новиков'];

// Детерминированные тестовые данные: при каждом запуске одинаковые
function buildStudents(count = 100) {
  let seed = 22;
  const rnd = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };

  const rows = [];
  for (let i = 0; i < count; i++) {
    const g = (i * 53) % 100;
    const c = (i * 37) % 100;
    const group = g < 40 ? 'ББМО-01-23' : g < 75 ? 'ББМО-02-23' : 'ББМО-03-23';
    const course = c < 30 ? 1 : c < 65 ? 2 : c < 85 ? 3 : 4;
    const name = `${FIRST_NAMES[i % 10]} ${LAST_NAMES[Math.floor(i / 10) % 10]}`;
    let grade = Math.round((2.5 + rnd() * 2.5) * 100) / 100;
    if (i === 0) grade = 5;
    if (i === 1) grade = 2.5;
    rows.push([name, group, course, grade]);
  }
  return rows;
}

// db: пул или любой объект с методом query(sql, params)
async function seedStudents(db, count = 100) {
  await db.query(STUDENTS_DDL);
  await db.query('TRUNCATE TABLE students');
  await db.query('INSERT INTO students (name, group_name, course, grade) VALUES ?', [buildStudents(count)]);
  return count;
}

module.exports = { buildStudents, seedStudents };