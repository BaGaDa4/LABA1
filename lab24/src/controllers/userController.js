const service = require('../services/userService');

// Контроллер: принимает уже провалидированные данные, вызывает сервис, выставляет ctx.status и ctx.body
module.exports = {
  async list(ctx) {
    ctx.body = await service.list(ctx.state.query);
  },
  async search(ctx) {
    ctx.body = await service.search(ctx.state.query);
  },
  async stats(ctx) {
    ctx.body = await service.stats();
  },
  async export(ctx) {
    const csv = await service.exportCsv(ctx.state.query);
    ctx.type = 'text/csv; charset=utf-8';
    ctx.set('Content-Disposition', 'attachment; filename="users.csv"');
    ctx.body = csv;
  },
  async get(ctx) {
    ctx.body = { data: await service.get(ctx.params.id) };
  },
  async create(ctx) {
    const user = await service.create(ctx.state.body);
    ctx.status = 201;
    ctx.body = { data: user };
  },
  async update(ctx) {
    ctx.body = { data: await service.update(ctx.params.id, ctx.state.body) };
  },
  async remove(ctx) {
    ctx.body = { data: await service.remove(ctx.params.id) };
  },
};