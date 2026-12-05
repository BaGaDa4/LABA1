const { HttpError } = require('./errors');

function compose(handlers) {
  return (ctx) => {
    const run = (i) => (i < handlers.length ? handlers[i](ctx, () => run(i + 1)) : Promise.resolve());
    return run(0);
  };
}

class Router {
  constructor() {
    this.routes = [];
  }

  add(method, pattern, handlers) {
    const keys = [];
    const source = pattern.replace(/\/:([A-Za-z_]\w*)/g, (_, key) => {
      keys.push(key);
      return '/([^/]+)';
    });
    this.routes.push({ method, regex: new RegExp(`^${source}$`), keys, handlers });
  }

  get(path, ...handlers) { this.add('GET', path, handlers); }
  post(path, ...handlers) { this.add('POST', path, handlers); }
  put(path, ...handlers) { this.add('PUT', path, handlers); }
  delete(path, ...handlers) { this.add('DELETE', path, handlers); }

  middleware() {
    return async (ctx) => {
      const path = ctx.path.length > 1 ? ctx.path.replace(/\/+$/, '') : ctx.path;
      const allowed = new Set();

      for (const route of this.routes) {
        const match = route.regex.exec(path);
        if (!match) continue;
        allowed.add(route.method);
        if (route.method !== ctx.method) continue;

        ctx.params = {};
        try {
          route.keys.forEach((key, i) => { ctx.params[key] = decodeURIComponent(match[i + 1]); });
        } catch {
          throw new HttpError(400, 'Bad URL');
        }
        return compose(route.handlers)(ctx);
      }

      if (allowed.size > 0) {
        ctx.set('Allow', [...allowed].join(', '));
        throw new HttpError(405, 'Method Not Allowed');
      }
      throw new HttpError(404, 'Not Found');
    };
  }
}

module.exports = Router;