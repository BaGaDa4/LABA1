const metrics = require('../services/metrics');

module.exports = {
  async cacheStats(ctx) {
    ctx.body = ctx.cache.stats();
  },
  async metrics(ctx) {
    const m = metrics.snapshot();
    ctx.body = { queries: m.queries, avgTime: m.avgTime, errors: m.errors, cacheHitRate: ctx.cache.stats().hitRate };
  },
};