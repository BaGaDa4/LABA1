const logger = require('../utils/logger');
const { HttpError, ValidationError, describeError, toHttpStatus } = require('../utils/errors');

// Централизованная обработка: ошибки MySQL → HTTP-статусы, структурированный JSON
module.exports = () => async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    const status = toHttpStatus(err);
    let message;
    if (status >= 500) {
      message = status === 503 ? 'База данных временно недоступна' : 'Внутренняя ошибка сервера';
      logger.error(`${ctx.method} ${ctx.url}: [${err.code || err.name}] ${err.message}`);
    } else if (err instanceof HttpError || err instanceof ValidationError) {
      message = err.message;
    } else {
      message = describeError(err);
    }
    ctx.status = status;
    ctx.body = {
      error: {
        status,
        code: err.code || err.name,
        message,
        ...(err.field && { field: err.field }),
        ...(err.index !== undefined && { index: err.index }),
        ...(err.transaction && { transaction: err.transaction }),
      },
    };
  }
};