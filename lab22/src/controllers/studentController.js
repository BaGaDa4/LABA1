const service = require('../services/studentService');

module.exports = {
  async list(ctx) { ctx.body = await service.list(ctx.db, ctx.query); },
  async stats(ctx) { ctx.body = await service.stats(ctx.db); },
  async search(ctx) { ctx.body = await service.search(ctx.db, ctx.query.q); },
  async get(ctx) { ctx.body = await service.get(ctx.db, ctx.params.id); },
  async create(ctx) {
    const student = await service.create(ctx.db, ctx.state.body);
    ctx.status = 201;
    ctx.body = student;
  },
  async batch(ctx) {
    const result = await service.createBatch(ctx.db, ctx.state.body);
    ctx.status = 201;
    ctx.body = result;
  },
  async update(ctx) { ctx.body = await service.update(ctx.db, ctx.params.id, ctx.state.body); },
  async remove(ctx) { ctx.body = await service.remove(ctx.db, ctx.params.id); },
};