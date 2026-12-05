const bcrypt = require('bcryptjs');
const User = require('../models/user');
const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');

const BCRYPT_ROUNDS = 10;

// имитация отправки email-уведомления
async function sendWelcomeEmail(email) {
  await new Promise((resolve) => setTimeout(resolve, 20));
  logger.service(`Email отправлен: ${email}`);
}

async function list(query) {
  const { page = 1, limit = 10 } = query;
  logger.service('Получение списка пользователей');
  const { data, total } = await User.findAll(query);
  return { data, pagination: { total, page, limit, pages: Math.ceil(total / limit) } };
}

async function get(id) {
  const user = await User.findById(id);
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

async function create(body) {
  logger.service(`Создание пользователя: ${body.email}`);
  logger.service('Проверка уникальности email');
  if (await User.findByEmail(body.email)) {
    logger.service('Email уже существует');
    throw new HttpError(409, 'Email already exists');
  }
  const data = { ...body };
  if (data.password) data.password = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
  const user = await User.create(data);
  await sendWelcomeEmail(user.email);
  return user;
}

async function update(id, body) {
  logger.service(`Обновление пользователя: ${id}`);
  if (body.email) {
    logger.service('Проверка уникальности email');
    const existing = await User.findByEmail(body.email);
    if (existing && String(existing._id) !== id) {
      logger.service('Email уже существует');
      throw new HttpError(409, 'Email already exists');
    }
  }
  const data = { ...body };
  if (data.password) data.password = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
  const user = await User.update(id, data);
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

async function remove(id) {
  logger.service(`Удаление пользователя: ${id}`);
  if (!(await User.delete(id))) throw new HttpError(404, 'User not found');
  return { deleted: true, id };
}

async function search({ q, limit = 10 }) {
  logger.service(`Поиск: ${q}`);
  const { data, total } = await User.findAll({ search: q, page: 1, limit });
  return { found: total, data };
}

async function stats() {
  logger.service('Подсчёт статистики');
  return User.stats();
}

function csvCell(value) {
  if (value === undefined || value === null) return '';
  let s = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;                 // защита от CSV-инъекции формул
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function exportCsv(query) {
  logger.service('Экспорт в CSV');
  const { data } = await User.findAll({ ...query, page: 1, limit: 0 });
  const cols = ['_id', 'name', 'email', 'group_name', 'course', 'age', 'created_at'];
  const lines = [cols.join(','), ...data.map((u) => cols.map((c) => csvCell(u[c])).join(','))];
  return `\uFEFF${lines.join('\r\n')}\r\n`;             // BOM, чтобы Excel понял UTF-8
}

module.exports = { list, get, create, update, remove, search, stats, exportCsv };