const { ValidationError } = require('../utils/errors');

const GROUP_RE = /^ББМО-\d{2}-\d{2}$/;
const COLUMNS = 'id, name, group_name, course, grade, created_at';
const SORTABLE = { id: 'id', name: 'name', grade: 'grade', created_at: 'created_at' };

function toId(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) throw new ValidationError('id должен быть положительным целым числом', 'id');
  return n;
}

function toInt(value, fallback, name, min, max) {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ValidationError(`${name} должен быть целым числом от ${min}${max === Infinity ? '' : ` до ${max}`}`, name);
  }
  return n;
}

function toGrade(value, name) {
  const n = Number(value);
  if (value === '' || !Number.isFinite(n) || n < 0 || n > 5) {
    throw new ValidationError(`${name} должна быть числом от 0 до 5`, name);
  }
  return n;
}

// Валидация данных студента. partial=true: проверяем только переданные поля (для update)
function validate(data, { partial = false } = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ValidationError('Ожидается объект с данными студента');
  }
  const has = (k) => data[k] !== undefined;
  const clean = {};

  if (!partial || has('name')) {
    if (typeof data.name !== 'string' || !data.name.trim()) throw new ValidationError('name обязательно', 'name');
    const name = data.name.trim();
    if (name.length < 2) throw new ValidationError('name слишком короткое (мин. 2 символа)', 'name');
    if (name.length > 100) throw new ValidationError('name слишком длинное (макс. 100 символов)', 'name');
    clean.name = name;
  }
  if (!partial || has('group_name')) {
    if (typeof data.group_name !== 'string' || !GROUP_RE.test(data.group_name.trim())) {
      throw new ValidationError('group_name не соответствует формату ББМО-XX-XX', 'group_name');
    }
    clean.group_name = data.group_name.trim();
  }
  if (!partial || has('course')) {
    if (!Number.isInteger(data.course) || data.course < 1 || data.course > 4) {
      throw new ValidationError('course должен быть целым числом от 1 до 4', 'course');
    }
    clean.course = data.course;
  }
  if (has('grade')) {
    if (data.grade === null) clean.grade = null;
    else if (typeof data.grade !== 'number' || !Number.isFinite(data.grade) || data.grade < 0 || data.grade > 5) {
      throw new ValidationError('grade должна быть числом от 0 до 5 (или null)', 'grade');
    } else clean.grade = data.grade;
  } else if (!partial) {
    clean.grade = null;
  }
  return clean;
}

function buildFilters(o) {
  const filters = [];
  const params = [];
  if (o.group_name !== undefined) { filters.push('group_name = ?'); params.push(String(o.group_name)); }
  if (o.course !== undefined) { filters.push('course = ?'); params.push(toInt(o.course, null, 'course', 1, 4)); }
  if (o.grade_min !== undefined) { filters.push('grade >= ?'); params.push(toGrade(o.grade_min, 'grade_min')); }
  if (o.grade_max !== undefined) { filters.push('grade <= ?'); params.push(toGrade(o.grade_max, 'grade_max')); }
  return { filters, params };
}

const num = (v) => (v === null || v === undefined ? null : Number(v));

// Data Access Object: вся работа с SQL инкапсулирована здесь.
// db: пул, соединение или обёртка Database (любой объект с async query(sql, params)).
class StudentDAO {
  constructor(db) {
    this.db = db;
  }

  async create(data) {
    const s = validate(data);
    const [result] = await this.db.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
      [s.name, s.group_name, s.course, s.grade]
    );
    return this.findById(result.insertId);
  }

  async findById(id) {
    const [rows] = await this.db.query(`SELECT ${COLUMNS} FROM students WHERE id = ?`, [toId(id)]);
    return rows[0] || null;
  }

  // options: limit, offset, group_name, course, grade_min, grade_max, sort, order
  async findAll(options = {}) {
    const limit = toInt(options.limit, 10, 'limit', 1, 100);
    const offset = toInt(options.offset, 0, 'offset', 0, Infinity);

    const sortKey = options.sort === undefined ? 'id' : options.sort;
    if (!SORTABLE[sortKey]) {
      throw new ValidationError(`sort должен быть одним из: ${Object.keys(SORTABLE).join(', ')}`, 'sort');
    }
    const orderKey = String(options.order || 'asc').toLowerCase();
    if (orderKey !== 'asc' && orderKey !== 'desc') throw new ValidationError('order должен быть asc или desc', 'order');

    const { filters, params } = buildFilters(options);
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [[{ total }]] = await this.db.query(`SELECT COUNT(*) AS total FROM students ${where}`, params);
    // имя столбца и направление берутся из белого списка, не из ввода пользователя
    const [data] = await this.db.query(
      `SELECT ${COLUMNS} FROM students ${where} ORDER BY ${SORTABLE[sortKey]} ${orderKey.toUpperCase()}, id ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return {
      data,
      pagination: { total, limit, offset, page: Math.floor(offset / limit) + 1, pages: Math.ceil(total / limit) },
    };
  }

  async update(id, data) {
    const sid = toId(id);
    const clean = validate(data, { partial: true });
    const keys = Object.keys(clean);                 // ключи только из validate: имена столбцов безопасны
    if (keys.length === 0) throw new ValidationError('Нет полей для обновления');
    const [result] = await this.db.query(
      `UPDATE students SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`,
      [...keys.map((k) => clean[k]), sid]
    );
    if (result.affectedRows === 0) return null;
    return this.findById(sid);
  }

  async delete(id) {
    const [result] = await this.db.query('DELETE FROM students WHERE id = ?', [toId(id)]);
    return result.affectedRows > 0;
  }

  async search(query) {
    if (typeof query !== 'string' || !query.trim()) throw new ValidationError('Строка поиска не может быть пустой', 'q');
    const pattern = `%${query.trim().replace(/[\\%_]/g, '\\$&')}%`;
    const [rows] = await this.db.query(
      `SELECT ${COLUMNS} FROM students WHERE name LIKE ? ORDER BY name, id LIMIT 50`,
      [pattern]
    );
    return rows;
  }

  async getStats() {
    const [[s]] = await this.db.query(
      'SELECT COUNT(*) AS total, AVG(grade) AS average, MIN(grade) AS min_grade, MAX(grade) AS max_grade FROM students'
    );
    const [byGroup] = await this.db.query(
      'SELECT group_name, COUNT(*) AS count FROM students GROUP BY group_name ORDER BY group_name'
    );
    const [byCourse] = await this.db.query(
      'SELECT course, COUNT(*) AS count FROM students GROUP BY course ORDER BY course'
    );
    return { total: s.total, average: num(s.average), min: num(s.min_grade), max: num(s.max_grade), byGroup, byCourse };
  }
}

module.exports = StudentDAO;