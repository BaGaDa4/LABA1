// Внедряет БД в ctx.db: клиент создаётся один раз при старте, здесь только передаётся в контекст
module.exports = (getDb) => async (ctx, next) => {
  ctx.db = getDb();
  await next();
};