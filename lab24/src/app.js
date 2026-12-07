const Koa = require('koa');
const config = require('./config');
const { getDb } = require('./db');
const loggerMiddleware = require('./middleware/loggerMiddleware');
const errorMiddleware = require('./middleware/errorMiddleware');
const helmetMiddleware = require('./middleware/helmetMiddleware');
const corsMiddleware = require('./middleware/corsMiddleware');
const rateLimitMiddleware = require('./middleware/rateLimitMiddleware');
const dbMiddleware = require('./middleware/dbMiddleware');
const bodyParser = require('./middleware/bodyParser');
const createRouter = require('./routes');

function createApp() {
  const app = new Koa();
  app.proxy = false;                                  // IP берём только из соединения, не из X-Forwarded-For

  app.use(async (ctx, next) => {                      // заголовок X-Group во всех ответах
    ctx.set('X-Group', config.groupHeader);
    await next();
  });
  app.use(loggerMiddleware());
  app.use(errorMiddleware());
  app.use(helmetMiddleware());                        // заголовки безопасности
  app.use(corsMiddleware());                          // CORS: белый список
  app.use(rateLimitMiddleware(config.rateLimit));     // 100 запросов/мин на IP
  app.use(dbMiddleware(getDb));
  app.use(bodyParser());
  app.use(createRouter());
  return app;
}

module.exports = createApp;