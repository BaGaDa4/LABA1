const Router = require('../utils/router');

module.exports = () => {
  const router = new Router();
  require('./auth')(router);
  require('./admin')(router);
  require('./users')(router);
  return router.middleware();
};