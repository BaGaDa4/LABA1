const NO_CACHE = new Set(['/api/cache/stats', '/api/metrics']);

module.exports = (cache) => async (ctx, next) => {
  const cacheable = ctx.method === 'GET' && ctx.path.startsWith('/api/') && !NO_CACHE.has(ctx.path);

  if (cacheable) {
    const hit = cache.get(ctx.url);
    if (hit !== undefined) {
      ctx.set('X-Cache', 'HIT');
      ctx.status = 200;
      ctx.body = hit;
      return;
    }
  }

  await next();

  if (cacheable && ctx.status === 200 && ctx.body) {
    cache.set(ctx.url, ctx.body);
    ctx.set('X-Cache', 'MISS');
  } else if (['POST', 'PUT', 'DELETE'].includes(ctx.method) && ctx.status < 400) {
    cache.clear();                       // инвалидация при изменении данных
  }
};