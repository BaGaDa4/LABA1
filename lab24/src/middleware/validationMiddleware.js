const { validateData } = require('../validation/userSchemas');

// validate({ body: schema, query: schema }): результат кладётся в ctx.state.body / ctx.state.query
module.exports = ({ body, query } = {}) => async (ctx, next) => {
  if (query) ctx.state.query = validateData(query, { ...ctx.query });
  if (body) ctx.state.body = validateData(body, ctx.state.body === undefined ? {} : ctx.state.body);
  return next();
};