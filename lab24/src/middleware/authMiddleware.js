const jwt = require('jsonwebtoken');
const config = require('../config');
const { HttpError } = require('../utils/errors');

// Проверка JWT, внедрение ctx.user
function authenticate() {
  return async (ctx, next) => {
    const [scheme, token] = ctx.get('Authorization').split(' ');
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Unauthorized');
    try {
      const p = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });
      ctx.state.user = { userId: p.userId, email: p.email, role: p.role };
    } catch (err) {
      throw new HttpError(401, err.name === 'TokenExpiredError'
        ? 'Token expired: refresh it via POST /api/auth/refresh'
        : 'Invalid token');
    }
    ctx.user = ctx.state.user;
    return next();
  };
}

const requireRole = (...roles) => async (ctx, next) => {
  const user = ctx.state.user;
  if (!user) throw new HttpError(401, 'Unauthorized');
  if (!roles.includes(user.role)) throw new HttpError(403, `Forbidden: ${roles.join(' or ')} role required`);
  return next();
};

// админ или владелец аккаунта (id в URL совпадает с userId из токена)
const adminOrOwner = () => async (ctx, next) => {
  const user = ctx.state.user;
  if (user.role === 'admin' || String(user.userId) === String(ctx.params.id)) return next();
  throw new HttpError(403, 'Forbidden: admin role or account owner required');
};

module.exports = { authenticate, requireRole, adminOrOwner };