const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');

const DB_DOWN = new Set(['ECONNREFUSED', 'ETIMEDOUT', 'PROTOCOL_CONNECTION_LOST', 'ER_ACCESS_DENIED_ERROR']);

// Централизованная обработка ошибок: валидация → 400, дубликат → 409, не найдено → 404, остальное → 500
module.exports = () => async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    let status = 500;
    let message = 'Internal Server Error';
    let details;

    if (err instanceof HttpError) {
      ({ status, message, details } = err);
    } else if (err && err.code === 'ER_DUP_ENTRY') {
      status = 409;
      message = 'Email already exists';
    } else if (err && DB_DOWN.has(err.code)) {
      status = 503;
      message = 'Database unavailable';
    }

    if (status >= 500) logger.error(`${ctx.method} ${ctx.url}: ${err.message}`);
    ctx.status = status;
    ctx.body = { error: message, ...(details && { details }), status };
  }
};