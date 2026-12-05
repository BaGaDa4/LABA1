const auth = require('../controllers/authController');
const validate = require('../middleware/validationMiddleware');
const { registerSchema, loginSchema, refreshSchema } = require('../validation/authSchemas');

module.exports = (router) => {
  router.post('/api/auth/register', validate({ body: registerSchema }), auth.register);
  router.post('/api/auth/login', validate({ body: loginSchema }), auth.login);
  router.post('/api/auth/refresh', validate({ body: refreshSchema }), auth.refresh);
  router.post('/api/auth/logout', validate({ body: refreshSchema }), auth.logout);
};