const userService = require('../services/userService');

module.exports = {
  async users(ctx) {
    ctx.body = await userService.list(ctx.state.query);
  },
};