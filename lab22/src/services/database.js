const { format } = require('mysql2');
const logger = require('../utils/logger');
const metrics = require('./metrics');

const MAX_LOG = 160;

function toLogText(sql, params) {
  let text;
  try {
    text = params === undefined ? sql : format(sql, params);
  } catch {
    text = sql;
  }
  text = text.replace(/\s+/g, ' ').trim();
  return text.length > MAX_LOG ? `${text.slice(0, MAX_LOG)}...` : text;
}

class Database {
  constructor(pool) {
    this.pool = pool;
  }

  // обычный запрос: пул сам берёт и возвращает соединение
  query(sql, params) {
    return this._run(this.pool, sql, params);
  }

  async _run(executor, sql, params) {
    const started = process.hrtime.bigint();
    try {
      const result = await executor.query(sql, params);
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      metrics.recordQuery(ms);
      logger.sql(toLogText(sql, params), ms);
      return result;
    } catch (err) {
      metrics.recordError();
      logger.sql(`ERROR ${err.code || ''}: ${toLogText(sql, params)}`);
      throw err;
    }
  }

  // work(tx): tx.query работает в рамках одной транзакции
  async transaction(work) {
    const connection = await this.pool.getConnection();
    const tx = { query: (sql, params) => this._run(connection, sql, params) };
    try {
      await connection.beginTransaction();
      logger.sql('BEGIN TRANSACTION');
      const result = await work(tx);
      await connection.commit();
      logger.sql('COMMIT');
      return result;
    } catch (err) {
      try {
        await connection.rollback();
        logger.sql('ROLLBACK');
      } catch (rollbackError) {
        logger.error(`Не удалось выполнить ROLLBACK: ${rollbackError.message}`);
      }
      throw err;
    } finally {
      connection.release();               // обязательное освобождение соединения
    }
  }

  close() {
    return this.pool.end();
  }
}

module.exports = Database;