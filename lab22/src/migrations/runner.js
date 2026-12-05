const fs = require('fs');
const path = require('path');

const TABLE_DDL = `CREATE TABLE IF NOT EXISTS migrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

function loadMigrations() {
  return fs.readdirSync(__dirname)
    .filter((f) => /^\d+_.+\.sql$/.test(f))
    .sort()
    .map((file) => {
      const text = fs.readFileSync(path.join(__dirname, file), 'utf8');
      const [upPart, downPart = ''] = text.split(/^-- \+migrate Down\s*$/m);
      return { name: file, up: upPart.replace(/^-- \+migrate Up\s*$/m, '').trim(), down: downPart.trim() };
    });
}

async function appliedNames(conn) {
  await conn.query(TABLE_DDL);
  const [rows] = await conn.query('SELECT name FROM migrations ORDER BY id');
  return rows.map((r) => r.name);
}

// conn: соединение с multipleStatements: true
async function up(conn) {
  const done = new Set(await appliedNames(conn));
  const applied = [];
  for (const m of loadMigrations()) {
    if (done.has(m.name)) continue;
    await conn.query(m.up);
    await conn.query('INSERT INTO migrations (name) VALUES (?)', [m.name]);
    applied.push(m.name);
  }
  return applied;
}

async function rollback(conn, { all = false } = {}) {
  const done = await appliedNames(conn);
  const byName = new Map(loadMigrations().map((m) => [m.name, m]));
  const targets = all ? [...done].reverse() : done.slice(-1);
  const rolledBack = [];
  for (const name of targets) {
    const m = byName.get(name);
    if (m && m.down) await conn.query(m.down);
    await conn.query('DELETE FROM migrations WHERE name = ?', [name]);
    rolledBack.push(name);
  }
  return rolledBack;
}

async function status(conn) {
  await conn.query(TABLE_DDL);
  const [rows] = await conn.query('SELECT name, applied_at FROM migrations ORDER BY id');
  const done = new Map(rows.map((r) => [r.name, r.applied_at]));
  return loadMigrations().map((m) => ({ name: m.name, appliedAt: done.get(m.name) || null }));
}

module.exports = { up, rollback, status };