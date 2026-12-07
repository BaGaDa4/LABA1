const users = require('../controllers/userController');
const validate = require('../middleware/validationMiddleware');
const { authenticate, adminOrOwner } = require('../middleware/authMiddleware');
const { createUser, updateUser, listQuery, searchQuery } = require('../validation/userSchemas');

module.exports = (router) => {
  // публичные: чтение
  router.get('/api/users', validate({ query: listQuery }), users.list);
  router.get('/api/users/search', validate({ query: searchQuery }), users.search);
  router.get('/api/users/stats', users.stats);
  router.get('/api/users/export', validate({ query: listQuery }), users.export);
  router.get('/api/users/:id', users.get);
  // защищённые: нужен JWT; изменять и удалять можно себя, админ может всех
  router.post('/api/users', authenticate(), validate({ body: createUser }), users.create);
  router.put('/api/users/:id', authenticate(), adminOrOwner(), validate({ body: updateUser }), users.update);
  router.delete('/api/users/:id', authenticate(), adminOrOwner(), users.remove);
};