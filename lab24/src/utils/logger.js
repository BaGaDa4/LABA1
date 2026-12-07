const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '..', '..', 'logs');
const ts = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const line = (tag, msg) => console.log(`[${ts()}] [${tag}] ${msg}`);

module.exports = {
  info: (m) => console.log(`[INFO] ${m}`),
  error: (m) => console.error(`[ERROR] ${m}`),
  http: (m) => line('HTTP', m),
  service: (m) => line('SERVICE', m),
  model: (m) => line('MODEL', m),
  // попытки входа пишем и в консоль, и в logs/auth.log
  auth: (m) => {
    line('AUTH', m);
    try {
      fs.mkdirSync(LOG_DIR, { recursive: true });
      fs.appendFileSync(path.join(LOG_DIR, 'auth.log'), `[${ts()}] ${m}\n`);
    } catch { /* логирование в файл не должно ронять сервер */ }
  },
};