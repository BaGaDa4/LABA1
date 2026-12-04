const GroupDAO = require('../models/GroupDAO');
const StudentDAO = require('../models/StudentDAO');
const { HttpError } = require('../utils/errors');

const list = (db) => new GroupDAO(db).findAll();
const create = (db, body) => new GroupDAO(db).create(body);

async function students(db, id, query) {
  const group = await new GroupDAO(db).findById(id);
  if (!group) throw new HttpError(404, 'Группа не найдена');
  const options = { group_name: group.name };
  for (const key of ['limit', 'offset', 'sort', 'order']) {
    if (query[key] !== undefined) options[key] = query[key];
  }
  const result = await new StudentDAO(db).findAll(options);
  return { group: group.name, ...result };
}

module.exports = { list, create, students };