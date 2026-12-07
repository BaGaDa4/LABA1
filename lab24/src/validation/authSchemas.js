const Joi = require('joi');

const email = Joi.string().trim().lowercase().max(254).email({ tlds: { allow: false } });

const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: email.required(),
  password: Joi.string().min(8).max(72).required(),
  group_name: Joi.string().trim().pattern(/^ББМО-\d{2}-\d{2}$/).default('ББМО-01-23'),
  age: Joi.number().integer().min(16).max(100),
  course: Joi.number().integer().min(1).max(4),
});

const loginSchema = Joi.object({
  email: email.required(),
  password: Joi.string().max(72).required(),
});

const refreshSchema = Joi.object({
  refreshToken: Joi.string().max(2000).required(),
});

module.exports = { registerSchema, loginSchema, refreshSchema };