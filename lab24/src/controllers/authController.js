const service = require('../services/authService');

module.exports = {
  async register(ctx) {
    const result = await service.register(ctx.state.body);
    ctx.status = 201;
    ctx.body = result;
  },
  async login(ctx) {
    ctx.body = await service.login(ctx.state.body, ctx.ip);
  },
  async refresh(ctx) {
    ctx.body = await service.refresh(ctx.state.body.refreshToken);
  },
  async logout(ctx) {
    ctx.body = { data: await service.logout(ctx.state.body.refreshToken) };
  },
};