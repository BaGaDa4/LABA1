const helmet = require('helmet');

const handler = helmet();                           // CSP, HSTS, X-Content-Type-Options и др.

// helmet рассчитан на (req, res, next): оборачиваем для Koa
module.exports = () => (ctx, next) =>
  new Promise((resolve, reject) => {
    handler(ctx.req, ctx.res, (err) => (err ? reject(err) : resolve()));
  }).then(next);