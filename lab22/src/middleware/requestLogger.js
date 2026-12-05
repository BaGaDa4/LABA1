const logger = require('../utils/logger');

module.exports = () => async (ctx, next) => {
  const started = Date.now();
  try {
    await next();
  } finally {
    logger.http(`${ctx.method} ${ctx.url} ${ctx.status} (${Date.now() - started}ms)`);
  }
};