const { ValidationError } = require('../utils/errors');

const GROUP_RE = /^ББМО-\d{2}-\d{2}$/;

class GroupDAO {
  constructor(db) {
    this.db = db;
  }

  async findAll() {
    const [rows] = await this.db.query(
      `SELECT g.id, g.name, g.created_at, COUNT(s.id) AS students
       FROM class_groups g LEFT JOIN students s ON s.group_name = g.name
       GROUP BY g.id, g.name, g.created_at ORDER BY g.name`
    );
    return rows;
  }

  async findById(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n < 1) throw new ValidationError('id должен быть положительным целым числом', 'id');
    const [rows] = await this.db.query('SELECT id, name, created_at FROM class_groups WHERE id = ?', [n]);
    return rows[0] || null;
  }

  async create(data) {
    if (!data || typeof data.name !== 'string' || !GROUP_RE.test(data.name.trim())) {
      throw new ValidationError('name не соответствует формату ББМО-XX-XX', 'name');
    }
    const [result] = await this.db.query('INSERT INTO class_groups (name) VALUES (?)', [data.name.trim()]);
    return this.findById(result.insertId);
  }
}

module.exports = GroupDAO;