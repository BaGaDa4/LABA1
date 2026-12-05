// Внедряем обёртку над пулом в ctx.db на раннем этапе: все контроллеры работают только через ctx.db.
// Соединения возвращаются в пул автоматически (query) или в finally (transaction).
module.exports = (database) => async (ctx, next) => {
  ctx.db = database;
  await next();
};