const readBody = require('../utils/readBody');
const { HttpError } = require('../utils/errors');

module.exports = ({ limit }) => async (ctx, next) => {
  if (!['POST', 'PUT', 'PATCH'].includes(ctx.method)) return next();

  const raw = await readBody(ctx.req, limit);         // ограничение размера тела
  if (raw.length > 0) {
    const type = (ctx.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/json') throw new HttpError(415, 'Ожидается Content-Type: application/json');
    try {
      ctx.state.body = JSON.parse(raw.toString('utf8'));
    } catch {
      throw new HttpError(400, 'Некорректный JSON');
    }
  }
  return next();
};