const config = require('./src/config');
const { createPool } = require('./src/config/database');
const { describeError, ValidationError } = require('./src/utils/errors');
const { seedStudents } = require('./src/utils/seed');
const StudentDAO = require('./src/models/StudentDAO');

const GROUP = config.group;
const fmt = (v) => (v === null || v === undefined ? '—' : Number(v).toFixed(2));
const section = (t) => console.log(`\n--- ${t} ---`);
const print = (s) => console.log(`  id=${s.id}, name=${s.name}, group=${s.group_name}, grade=${fmt(s.grade)}`);
const plural = (n, [one, few, many]) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};
const students = (n) => `${n} ${plural(n, ['студент', 'студента', 'студентов'])}`;

async function attempt(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ValidationError) {
      console.log(`✖ Ошибка: ${err.message}`);
      return null;
    }
    throw err;
  }
}

async function main() {
  if (!config.db.password) {
    console.error('✖ Не задан DB_PASSWORD: создайте файл lab22/.env');
    process.exit(1);
  }
  const pool = createPool();
  try {
    await seedStudents(pool, 100);            // таблица очищается и заполняется 100 студентами
    const dao = new StudentDAO(pool);

    console.log(`=== StudentDAO (группа ${GROUP}) ===`);

    section('Создание с валидацией');
    const created = await attempt(() => dao.create({ name: 'Иван Тестов', group_name: GROUP, course: 2, grade: 4.5 }));
    if (created) console.log(`✔ Создан: id=${created.id}, name=${created.name}`);
    await attempt(() => dao.create({ name: 'А', group_name: GROUP, course: 2 }));
    await attempt(() => dao.create({ name: 'Мария', group_name: 'ABC-1', course: 2 }));
    await attempt(() => dao.create({ name: 'Петр', group_name: GROUP, course: 7 }));

    section('Пагинация');
    const page = await dao.findAll({ limit: 5, offset: 0 });
    console.log('findAll({ limit: 5, offset: 0 }):');
    console.log(`  Всего: ${page.pagination.total}, Страница: ${page.pagination.page}/${page.pagination.pages}`);
    page.data.slice(0, 2).forEach(print);
    console.log('  ...');

    section('Фильтры');
    const f1 = await dao.findAll({ group_name: GROUP, course: 2, limit: 100 });
    console.log(`findAll({ group_name: '${GROUP}', course: 2 }):`);
    console.log(`  Найдено: ${students(f1.pagination.total)}`);
    const f2 = await dao.findAll({ grade_min: 4.0, grade_max: 5.0, limit: 100 });
    console.log('findAll({ grade_min: 4.0, grade_max: 5.0 }):');
    console.log(`  Найдено: ${students(f2.pagination.total)}`);

    section('Сортировка');
    const top = await dao.findAll({ sort: 'grade', order: 'desc', limit: 3 });
    console.log("findAll({ sort: 'grade', order: 'desc', limit: 3 }):");
    top.data.forEach(print);
    const byName = await dao.findAll({ sort: 'name', order: 'asc', limit: 3 });
    console.log("findAll({ sort: 'name', order: 'asc', limit: 3 }):");
    byName.data.forEach(print);

    section('Поиск');
    const found = await dao.search('Иван');
    console.log("search('Иван'):");
    console.log(`  Найдено: ${students(found.length)}`);
    found.slice(0, 3).forEach((s) => console.log(`  id=${s.id}, name=${s.name}`));

    section('Обновление и удаление');
    const updated = await dao.update(created.id, { grade: 4.9 });
    console.log(`✔ update: id=${updated.id}, grade=${fmt(updated.grade)}`);
    await attempt(() => dao.update(created.id, { course: 9 }));
    console.log(`✔ delete: ${(await dao.delete(created.id)) ? 'удалён' : 'не найден'} (id=${created.id})`);

    section('Статистика');
    const st = await dao.getStats();
    console.log(`Всего студентов:      ${st.total}`);
    console.log(`Средний балл:         ${fmt(st.average)}`);
    console.log(`Минимальная оценка:   ${fmt(st.min)}`);
    console.log(`Максимальная оценка:  ${fmt(st.max)}`);
    console.log('\nПо группам:');
    st.byGroup.forEach((g) => console.log(`  ${g.group_name}: ${g.count}`));
    console.log('\nПо курсам:');
    st.byCourse.forEach((c) => console.log(`  ${c.course} курс: ${c.count}`));
  } catch (err) {
    console.error(`\n✖ [${err.code || err.name}] ${describeError(err, config.db)}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();