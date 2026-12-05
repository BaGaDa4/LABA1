const { HttpError } = require('./errors');

// Чтение тела запроса с ограничением размера. Лишние данные не копим, но дочитываем,
// чтобы клиент получил корректный ответ 413.
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    let finished = false;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        tooLarge = true;
        chunks.length = 0;
        if (size > limit * 10) req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      finished = true;
      if (tooLarge) reject(new HttpError(413, 'Тело запроса слишком большое'));
      else resolve(Buffer.concat(chunks));
    });
    req.on('error', reject);
    req.on('close', () => {
      if (!finished) reject(new HttpError(tooLarge ? 413 : 400, tooLarge ? 'Тело запроса слишком большое' : 'Соединение закрыто'));
    });
  });
}

module.exports = readBody;