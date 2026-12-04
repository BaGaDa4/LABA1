class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

class ValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

// Понятное описание ошибки. hint: { host, port, user, database, sql }
function describeError(err, hint = {}) {
  const target = hint.host ? `${hint.host}:${hint.port}` : '';
  const msg = err.sqlMessage || err.message || '';

  switch (err.code) {
    case 'ECONNREFUSED':
      return `Сервер недоступен${target ? `: ${target}` : ''}`;
    case 'ETIMEDOUT':
      return `Превышено время ожидания подключения${target ? `: ${target}` : ''}`;
    case 'ENOTFOUND':
      return `Хост не найден${target ? `: ${target}` : ''}`;
    case 'PROTOCOL_CONNECTION_LOST':
    case 'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR':
    case 'PROTOCOL_ENQUEUE_AFTER_QUIT':
      return 'Соединение с сервером потеряно';
    case 'ER_ACCESS_DENIED_ERROR':
      return `Неверный пароль для пользователя ${hint.user || ''}`.trim();
    case 'ER_BAD_DB_ERROR':
      return `База данных не существует: ${hint.database || ''} (создайте её, см. инструкцию)`;
    case 'ER_DBACCESS_DENIED_ERROR':
      return `Нет прав на базу данных ${hint.database || ''}`.trim();
    case 'ER_PARSE_ERROR':
      return `Синтаксическая ошибка${hint.sql ? `: ${hint.sql}` : ''}`;
    case 'ER_DUP_ENTRY': {
      const m = /Duplicate entry '(.*)' for key '(.*)'/.exec(msg);
      return m ? `Дублирование ключа: значение '${m[1]}' уже существует (ключ ${m[2]})` : `Дублирование ключа: ${msg}`;
    }
    case 'ER_BAD_NULL_ERROR': {
      const m = /Column '(.*)' cannot be null/.exec(msg);
      return `NULL в NOT NULL столбце: ${m ? m[1] : msg}`;
    }
    case 'ER_NO_REFERENCED_ROW':
    case 'ER_NO_REFERENCED_ROW_2':
      return 'Нарушение внешнего ключа: связанная запись не найдена';
    case 'ER_ROW_IS_REFERENCED':
    case 'ER_ROW_IS_REFERENCED_2':
      return 'Запись используется в другой таблице';
    default:
      return msg || String(err);
  }
}

// Маппинг ошибок MySQL/сети в HTTP-статусы
const STATUS_BY_CODE = {
  ER_DUP_ENTRY: 409,
  ER_ROW_IS_REFERENCED: 409,
  ER_ROW_IS_REFERENCED_2: 409,
  ER_NO_REFERENCED_ROW: 400,
  ER_NO_REFERENCED_ROW_2: 400,
  ER_BAD_NULL_ERROR: 400,
  ER_DATA_TOO_LONG: 400,
  ECONNREFUSED: 503,
  ETIMEDOUT: 503,
  ENOTFOUND: 503,
  PROTOCOL_CONNECTION_LOST: 503,
  ER_ACCESS_DENIED_ERROR: 503,
};

function toHttpStatus(err) {
  if (err instanceof HttpError) return err.status;
  if (err instanceof ValidationError) return 400;
  if (err instanceof URIError) return 400;
  return STATUS_BY_CODE[err.code] || 500;
}

module.exports = { HttpError, ValidationError, describeError, toHttpStatus };