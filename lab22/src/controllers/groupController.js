const service = require('../services/groupService');

module.exports = {
  async list(ctx) { ctx.body = await service.list(ctx.db); },
  async create(ctx) {
    const group = await service.create(ctx.db, ctx.state.body);
    ctx.status = 201;
    ctx.body = group;
  },
  async students(ctx) { ctx.body = await service.students(ctx.db, ctx.params.id, ctx.query); },
};