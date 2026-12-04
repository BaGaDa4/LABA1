const { HttpError } = require('../utils/errors');
const students = require('../controllers/studentController');
const groups = require('../controllers/groupController');
const system = require('../controllers/systemController');

const routes = [];   // таблица маршрутов { method, pattern, handler }

function route(method, pattern, handler) {
  const keys = [];
  const source = pattern.replace(/\/:([A-Za-z_]\w*)/g, (_, key) => {
    keys.push(key);
    return '/([^/]+)';
  });
  routes.push({ method, pattern, regex: new RegExp(`^${source}$`), keys, handler });
}

// специфичные маршруты регистрируем раньше параметризованных
route('GET', '/api/students', students.list);
route('GET', '/api/students/stats', students.stats);
route('GET', '/api/students/search', students.search);
route('GET', '/api/students/:id', students.get);
route('POST', '/api/students', students.create);
route('POST', '/api/students/batch', students.batch);
route('PUT', '/api/students/:id', students.update);
route('DELETE', '/api/students/:id', students.remove);

route('GET', '/api/groups', groups.list);
route('POST', '/api/groups', groups.create);
route('GET', '/api/groups/:id/students', groups.students);

route('GET', '/api/cache/stats', system.cacheStats);
route('GET', '/api/metrics', system.metrics);

module.exports = () => async (ctx) => {
  const path = ctx.path.length > 1 ? ctx.path.replace(/\/+$/, '') : ctx.path;
  const allowed = new Set();

  for (const r of routes) {
    const match = r.regex.exec(path);
    if (!match) continue;
    allowed.add(r.method);
    if (r.method !== ctx.method) continue;

    ctx.params = {};
    r.keys.forEach((key, i) => { ctx.params[key] = decodeURIComponent(match[i + 1]); });
    return r.handler(ctx);
  }

  if (allowed.size > 0) {
    ctx.set('Allow', [...allowed].join(', '));
    throw new HttpError(405, 'Method Not Allowed');
  }
  throw new HttpError(404, 'Not Found');
};