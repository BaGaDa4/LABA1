const config = require('../config');
const { HttpError } = require('../utils/errors');

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooBig = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) tooBig = true;
      else chunks.push(chunk);
    });
    req.on('end', () => (tooBig ? reject(new HttpError(413, 'Payload Too Large')) : resolve(Buffer.concat(chunks))));
    req.on('error', reject);
  });
}

module.exports = () => async (ctx, next) => {
  if (!['POST', 'PUT', 'PATCH'].includes(ctx.method)) return next();
  const raw = await readBody(ctx.req, config.maxBodyBytes);      // ограничение размера тела
  if (raw.length > 0) {
    try {
      ctx.state.body = JSON.parse(raw.toString('utf8'));
    } catch {
      throw new HttpError(400, 'Invalid JSON');
    }
  }
  return next();
};