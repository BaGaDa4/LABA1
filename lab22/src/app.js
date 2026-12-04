const Koa = require('koa');
const config = require('./config');
const metrics = require('./services/metrics');
const requestLogger = require('./middleware/requestLogger');
const errorHandler = require('./middleware/errorHandler');
const dbMiddleware = require('./middleware/db');
const cacheMiddleware = require('./middleware/cache');
const bodyParser = require('./middleware/bodyParser');
const router = require('./routes');

function createApp({ database, cache }) {
  const app = new Koa();
  app.context.cache = cache;
  app.context.metrics = metrics;

  app.use(requestLogger());
  app.use(errorHandler());
  app.use(dbMiddleware(database));
  app.use(cacheMiddleware(cache));
  app.use(bodyParser({ limit: config.server.maxBodyBytes }));
  app.use(router());
  return app;
}

module.exports = createApp;