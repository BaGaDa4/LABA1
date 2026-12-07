const { getDb } = require('../db');
const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');
const { validateData, createUser, updateUser } = require('../validation/userSchemas');

// пароль и служебные поля наружу не отдаются
const COLUMNS = 'id, name, email, group_name, age, course, role, created_at, updated_at';
const SORTABLE = new Set(['name', 'email', 'age', 'course', 'created_at']);
const FULLTEXT = 'MATCH(name, email) AGAINST (? IN NATURAL LANGUAGE MODE)';

function toId(id) {
  const s = String(id);
  return /^\d{1,10}$/.test(s) && Number(s) <= 2147483647 ? Number(s) : null;
}

const dup = (err) => (err && err.code === 'ER_DUP_ENTRY' ? new HttpError(409, 'Email already exists') : err);

function buildWhere(o) {
  const where = [];
  const params = [];
  if (o.group_name) { where.push('group_name = ?'); params.push(o.group_name); }
  if (o.course !== undefined) { where.push('course = ?'); params.push(o.course); }
  if (o.age_min !== undefined) { where.push('age >= ?'); params.push(o.age_min); }
  if (o.age_max !== undefined) { where.push('age <= ?'); params.push(o.age_max); }
  if (o.search) { where.push(FULLTEXT); params.push(o.search); }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

// имя столбца берётся только из белого списка
function buildOrder(sort, hasSearch) {
  if (sort) {
    const desc = sort.startsWith('-');
    const field = desc ? sort.slice(1) : sort;
    if (SORTABLE.has(field)) return `${field} ${desc ? 'DESC' : 'ASC'}, id ASC`;
  }
  return hasSearch ? 'score DESC, id ASC' : 'id ASC';
}

// Модель инкапсулирует весь SQL
class User {
  static db() {
    return getDb();
  }

  // options: page, limit (0 = без ограничения), group_name, course, age_min, age_max, sort, search
  static async findAll(options = {}) {
    const { page = 1, limit = 10 } = options;
    const { clause, params } = buildWhere(options);
    const hasSearch = Boolean(options.search);

    const sql = `SELECT ${COLUMNS}${hasSearch ? `, ${FULLTEXT} AS score` : ''} FROM users ${clause}
      ORDER BY ${buildOrder(options.sort, hasSearch)}${limit > 0 ? ' LIMIT ? OFFSET ?' : ''}`;
    const dataParams = [
      ...(hasSearch ? [options.search] : []),
      ...params,
      ...(limit > 0 ? [limit, (page - 1) * limit] : []),
    ];

    logger.model('SELECT users');
    const [data] = await this.db().query(sql, dataParams);
    const [[{ total }]] = await this.db().query(`SELECT COUNT(*) AS total FROM users ${clause}`, params);
    return { data, total };
  }

  static async findById(id) {
    const uid = toId(id);
    if (uid === null) return null;
    logger.model('SELECT by id');
    const [rows] = await this.db().query(`SELECT ${COLUMNS} FROM users WHERE id = ?`, [uid]);
    return rows[0] || null;
  }

  // для входа и проверки уникальности: строка целиком (с хэшем пароля)
  static async findByEmail(email) {
    logger.model('SELECT by email');
    const [rows] = await this.db().query('SELECT * FROM users WHERE email = ?', [String(email).trim().toLowerCase()]);
    return rows[0] || null;
  }

  static async create(data) {
    const u = validateData(createUser, data);
    logger.model('INSERT INTO users');
    try {
      const [result] = await this.db().query(
        'INSERT INTO users (name, email, group_name, age, course, password) VALUES (?, ?, ?, ?, ?, ?)',
        [u.name, u.email, u.group_name, u.age ?? null, u.course ?? null, u.password ?? null]
      );
      return this.findById(result.insertId);
    } catch (err) {
      throw dup(err);
    }
  }

  static async update(id, data) {
    const uid = toId(id);
    if (uid === null) return null;
    const clean = validateData(updateUser, data);
    const keys = Object.keys(clean);                       // ключи только из схемы Joi: имена столбцов безопасны
    logger.model('UPDATE users');
    try {
      await this.db().query(
        `UPDATE users SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [...keys.map((k) => clean[k]), uid]
      );
    } catch (err) {
      throw dup(err);
    }
    return this.findById(uid);
  }

  static async delete(id) {
    const uid = toId(id);
    if (uid === null) return false;
    logger.model('DELETE FROM users');
    const [result] = await this.db().query('DELETE FROM users WHERE id = ?', [uid]);
    return result.affectedRows > 0;
  }

  static async stats() {
    logger.model('SELECT aggregates');
    const [[t]] = await this.db().query('SELECT COUNT(*) AS total, AVG(age) AS avg_age FROM users');
    const [byGroup] = await this.db().query(
      'SELECT group_name, COUNT(*) AS n FROM users GROUP BY group_name ORDER BY group_name'
    );
    const [byCourse] = await this.db().query(
      'SELECT course, COUNT(*) AS n FROM users WHERE course IS NOT NULL GROUP BY course ORDER BY course'
    );
    return {
      total: t.total,
      averageAge: t.avg_age === null ? null : Number(Number(t.avg_age).toFixed(1)),
      byGroup: Object.fromEntries(byGroup.map((r) => [r.group_name, r.n])),
      byCourse: Object.fromEntries(byCourse.map((r) => [String(r.course), r.n])),
    };
  }
}

module.exports = User;