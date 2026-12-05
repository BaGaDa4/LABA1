const config = require('../config');

// CORS с белым списком origin; для чужих origin заголовки Access-Control-* не выдаются
module.exports = () => async (ctx, next) => {
  const origin = ctx.get('Origin');
  if (origin && config.corsOrigins.includes(origin)) {
    ctx.vary('Origin');
    ctx.set('Access-Control-Allow-Origin', origin);
    if (ctx.method === 'OPTIONS') {
      ctx.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      ctx.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      ctx.set('Access-Control-Max-Age', '600');
      ctx.status = 204;
      return;
    }
  } else if (origin && ctx.method === 'OPTIONS') {
    ctx.status = 403;
    ctx.body = { error: 'Origin not allowed', status: 403 };
    return;
  }
  await next();
};