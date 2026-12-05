const mysql = require('mysql2/promise');
const config = require('./index');

function connectionOptions(overrides = {}) {
  const { host, port, user, password, database } = config.db;
  return { host, port, user, password, database, charset: 'utf8mb4', decimalNumbers: true, ...overrides };
}

// Одиночное соединение
function createConnection(overrides = {}) {
  return mysql.createConnection(connectionOptions(overrides));
}

// Пул соединений
function createPool(overrides = {}) {
  return mysql.createPool({
    ...connectionOptions(),
    waitForConnections: true,
    connectionLimit: config.db.connectionLimit,
    queueLimit: 0,
    ...overrides,
  });
}

module.exports = { connectionOptions, createConnection, createPool };