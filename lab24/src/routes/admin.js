const admin = require('../controllers/adminController');
const validate = require('../middleware/validationMiddleware');
const { authenticate, requireRole } = require('../middleware/authMiddleware');
const { listQuery } = require('../validation/userSchemas');

module.exports = (router) => {
  router.get('/api/admin/users', authenticate(), requireRole('admin'), validate({ query: listQuery }), admin.users);
};