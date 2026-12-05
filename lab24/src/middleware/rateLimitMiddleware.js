const { HttpError } = require('../utils/errors');

// Ограничение частоты: max запросов за окно windowMs на один IP (хранится в памяти)
module.exports = ({ windowMs, max }) => {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of hits) if (entry.reset <= now) hits.delete(ip);
  }, windowMs).unref();

  return async (ctx, next) => {
    const now = Date.now();
    let entry = hits.get(ctx.ip);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(ctx.ip, entry);
    }
    entry.count++;
    ctx.set('X-RateLimit-Limit', String(max));
    ctx.set('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (entry.count > max) {
      ctx.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
      throw new HttpError(429, 'Too Many Requests');
    }
    await next();
  };
};