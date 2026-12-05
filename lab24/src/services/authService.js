const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/user');
const RefreshToken = require('../models/refreshToken');
const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');

const ROUNDS = 10;
// для неизвестных email сравниваем с фиктивным хэшем, чтобы время ответа не выдавало существование аккаунта
const DUMMY_HASH = bcrypt.hashSync('dummy-password', ROUNDS);

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

async function issueTokens(user) {
  const accessToken = jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    config.jwt.secret,
    { algorithm: 'HS256', expiresIn: config.jwt.accessTtl }
  );
  const refreshToken = jwt.sign(
    { userId: user.id, jti: crypto.randomUUID() },
    config.jwt.refreshSecret,
    { algorithm: 'HS256', expiresIn: config.jwt.refreshTtl }
  );
  await RefreshToken.save(user.id, sha256(refreshToken), new Date(Date.now() + config.jwt.refreshTtl * 1000));
  return { accessToken, refreshToken, expiresIn: config.jwt.accessTtl };
}

async function register(body) {
  logger.auth(`Регистрация: ${body.email}`);
  if (await User.findByEmail(body.email)) throw new HttpError(409, 'Email already exists');
  const password = await bcrypt.hash(body.password, ROUNDS);       // пароль в открытом виде не хранится
  const user = await User.create({ ...body, password });
  const tokens = await issueTokens(user);
  return { data: { userId: user.id, email: user.email }, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
}

async function login({ email, password }, ip) {
  const user = await User.findByEmail(email);
  const ok = await bcrypt.compare(password, user && user.password ? user.password : DUMMY_HASH);
  if (!user || !user.password || !ok) {
    logger.auth(`Неудачная попытка входа: ${email} (ip ${ip})`);
    throw new HttpError(401, 'Invalid credentials');               // без деталей: что именно неверно
  }
  logger.auth(`Успешный вход: ${email} (ip ${ip}, роль ${user.role})`);
  return issueTokens(user);
}

async function refresh(refreshToken) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, config.jwt.refreshSecret, { algorithms: ['HS256'] });
  } catch (err) {
    throw new HttpError(401, err.name === 'TokenExpiredError' ? 'Refresh token expired: log in again' : 'Invalid token');
  }
  const hash = sha256(refreshToken);
  if (!(await RefreshToken.find(hash))) throw new HttpError(401, 'Invalid token');
  const user = await User.findById(String(payload.userId));
  if (!user) throw new HttpError(401, 'Invalid token');
  await RefreshToken.remove(hash);                                  // ротация: старый токен больше не работает
  logger.auth(`Токен обновлён: ${user.email}`);
  return issueTokens(user);
}

async function logout(refreshToken) {
  const removed = await RefreshToken.remove(sha256(refreshToken));
  logger.auth(removed ? 'Выход: refresh-токен отозван' : 'Выход: токен не найден');
  return { loggedOut: true };
}

module.exports = { register, login, refresh, logout };