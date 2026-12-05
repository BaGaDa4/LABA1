const config = require('../config');

const pad = (n) => String(n).padStart(2, '0');

function timestamp() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

module.exports = {
  timestamp,
  info: (msg) => console.log(`[INFO] ${msg}`),
  warn: (msg) => console.warn(`[WARN] ${msg}`),
  error: (msg) => console.error(`[ERROR] ${msg}`),
  http: (msg) => console.log(`[${timestamp()}] [HTTP] ${msg}`),
  sql: (msg, ms) =>
    console.log(`[${timestamp()}] [${config.group}] ${msg}${ms !== undefined ? ` (${ms.toFixed(1)}ms)` : ''}`),
};