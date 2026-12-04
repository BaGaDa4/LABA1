const StudentDAO = require('../models/StudentDAO');
const { HttpError, ValidationError } = require('../utils/errors');

const LIST_KEYS = ['limit', 'offset', 'group_name', 'course', 'grade_min', 'grade_max', 'sort', 'order'];

const pick = (query, keys) => Object.fromEntries(keys.filter((k) => query[k] !== undefined).map((k) => [k, query[k]]));
const round2 = (v) => (v === null ? null : Number(v.toFixed(2)));

async function list(db, query) {
  return new StudentDAO(db).findAll(pick(query, LIST_KEYS));
}

async function get(db, id) {
  const student = await new StudentDAO(db).findById(id);
  if (!student) throw new HttpError(404, 'Студент не найден');
  return student;
}

async function search(db, q) {
  const data = await new StudentDAO(db).search(q);
  return { data, count: data.length };
}

async function create(db, body) {
  return new StudentDAO(db).create(body);
}

async function update(db, id, body) {
  const student = await new StudentDAO(db).update(id, body);
  if (!student) throw new HttpError(404, 'Студент не найден');
  return student;
}

async function remove(db, id) {
  const deleted = await new StudentDAO(db).delete(id);
  if (!deleted) throw new HttpError(404, 'Студент не найден');
  return { deleted: true, id: Number(id) };
}

async function stats(db) {
  const s = await new StudentDAO(db).getStats();
  return {
    total: s.total,
    averageGrade: round2(s.average),
    minGrade: round2(s.min),
    maxGrade: round2(s.max),
    byGroup: Object.fromEntries(s.byGroup.map((r) => [r.group_name, r.count])),
    byCourse: Object.fromEntries(s.byCourse.map((r) => [r.course, r.count])),
  };
}

// Массовое создание в одной транзакции: ошибка любого INSERT откатывает все
async function createBatch(db, list) {
  if (!Array.isArray(list) || list.length === 0) throw new ValidationError('Ожидается непустой массив студентов');
  if (list.length > 100) throw new ValidationError('Максимум 100 студентов за один запрос');

  let index = -1;
  try {
    const created = await db.transaction(async (tx) => {
      const dao = new StudentDAO(tx);
      const result = [];
      for (const item of list) {
        index++;
        result.push(await dao.create(item));
      }
      return result;
    });
    return { created: created.length, transaction: 'committed', ids: created.map((s) => s.id) };
  } catch (err) {
    err.transaction = 'rolled back';
    err.index = index;
    throw err;
  }
}

module.exports = { list, get, search, create, update, remove, stats, createBatch };