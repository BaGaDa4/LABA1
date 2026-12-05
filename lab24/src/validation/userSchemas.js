const Joi = require('joi');
const { ValidationError } = require('../utils/errors');

const GROUP_RE = /^ББМО-\d{2}-\d{2}$/;
const SORT_FIELDS = ['name', 'email', 'age', 'course', 'created_at'];
const SORT_VALUES = SORT_FIELDS.flatMap((f) => [f, `-${f}`]);

const fields = {
  name: Joi.string().trim().min(2).max(100),
  email: Joi.string().trim().lowercase().max(254).email({ tlds: { allow: false } }),
  group_name: Joi.string().trim().pattern(GROUP_RE),
  age: Joi.number().integer().min(16).max(100),
  course: Joi.number().integer().min(1).max(4),
  password: Joi.string().min(6).max(72),
};

const createUser = Joi.object({
  name: fields.name.required(),
  email: fields.email.required(),
  group_name: fields.group_name.required(),
  age: fields.age,
  course: fields.course,
  password: fields.password,
});

const updateUser = Joi.object({
  name: fields.name,
  email: fields.email,
  group_name: fields.group_name,
  age: fields.age,
  course: fields.course,
  password: fields.password,
}).min(1);

const listQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  group_name: fields.group_name,
  course: fields.course,
  age_min: Joi.number().integer().min(0).max(150),
  age_max: Joi.number().integer().min(0).max(150),
  sort: Joi.string().valid(...SORT_VALUES),         // белый список полей сортировки
  search: Joi.string().trim().min(1).max(100),
});

const searchQuery = Joi.object({
  q: Joi.string().trim().min(1).max(100).required(),
  limit: Joi.number().integer().min(1).max(100).default(10),
});

const chars = (n) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'символ';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'символа';
  return 'символов';
};

function translate(d) {
  const lim = d.context && d.context.limit;
  switch (d.type) {
    case 'any.required': return 'обязательное поле';
    case 'string.empty': return 'не может быть пустым';
    case 'string.base': return 'должно быть строкой';
    case 'string.min': return `минимум ${lim} ${chars(lim)}`;
    case 'string.max': return `максимум ${lim} ${chars(lim)}`;
    case 'string.email': return 'неверный формат';
    case 'string.pattern.base': return 'неверный формат (ожидается ББМО-XX-XX)';
    case 'number.base': return 'должно быть числом';
    case 'number.integer': return 'должно быть целым числом';
    case 'number.min': return lim === 1 ? 'должно быть больше 0' : `минимальное значение ${lim}`;
    case 'number.max': return `максимальное значение ${lim}`;
    case 'object.unknown': return 'неизвестное поле';
    case 'object.base': return 'должно быть объектом';
    case 'object.min': return 'нужно передать хотя бы одно поле';
    case 'any.only': return 'недопустимое значение';
    default: return d.message;
  }
}

// Валидация + приведение типов; неизвестные поля запрещены (защита от mass assignment и NoSQL-инъекций)
function validateData(schema, value) {
  const { value: clean, error } = schema.validate(value, { abortEarly: false, convert: true, allowUnknown: false });
  if (error) {
    throw new ValidationError(error.details.map((d) => ({ field: d.path.join('.') || '(body)', message: translate(d) })));
  }
  return clean;
}

module.exports = { createUser, updateUser, listQuery, searchQuery, validateData };