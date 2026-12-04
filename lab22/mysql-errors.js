const config = require('./src/config');
const { createPool, createConnection } = require('./src/config/database');
const { describeError } = require('./src/utils/errors');

const TOTAL_ROWS = 100000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1];
const wants = (name) => !only || only === name;

async function expectError(fn, hint) {
  try {
    await fn();
    console.log('? Ошибка не возникла');
  } catch (err) {
    console.log(`[${err.code || err.name}] ${describeError(err, hint)}`);
  }
}

function trackMemory() {
  if (global.gc) global.gc();
  const base = process.memoryUsage().heapUsed;
  let peak = base;
  const timer = setInterval(() => { peak = Math.max(peak, process.memoryUsage().heapUsed); }, 10);
  return {
    stop() {
      clearInterval(timer);
      peak = Math.max(peak, process.memoryUsage().heapUsed);
      return (peak - base) / 1024 / 1024;
    },
  };
}

async function setupDemoTables(pool) {
  await pool.query('DROP TABLE IF EXISTS demo_notes');
  await pool.query('DROP TABLE IF EXISTS demo_users');
  await pool.query('CREATE TABLE demo_users (id INT PRIMARY KEY, name VARCHAR(50) NOT NULL) ENGINE=InnoDB');
  await pool.query(`CREATE TABLE demo_notes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    note VARCHAR(100),
    FOREIGN KEY (user_id) REFERENCES demo_users(id)
  ) ENGINE=InnoDB`);
  await pool.query("INSERT INTO demo_users (id, name) VALUES (1, 'Иван')");
}

// ---------- 1. Категории ошибок ----------
async function demoErrors(pool) {
  console.log('=== Демонстрация ошибок ===');

  console.log('-- Сетевые --');
  await expectError(async () => (await createConnection({ host: '127.0.0.1', port: 9999 })).end(),
    { host: '127.0.0.1', port: 9999 });
  await expectError(async () => (await createConnection({ host: '10.255.255.1', connectTimeout: 1500 })).end(),
    { host: '10.255.255.1', port: 3306 });
  await expectError(async () => {
    const victim = await createConnection();
    const killer = await createConnection();
    try {
      await killer.query(`KILL CONNECTION ${victim.connection.threadId}`);   // сервер рвёт соединение
      await sleep(300);
      await victim.query('SELECT 1');
    } finally {
      await killer.end();
      victim.destroy();
    }
  });

  console.log('-- Аутентификация --');
  await expectError(() => createConnection({ password: 'wrong_password_123' }), { user: config.db.user });

  console.log('-- Синтаксис --');
  await expectError(() => pool.query('SELECT * FRM students'), { sql: 'SELECT * FRM students' });

  console.log('-- Конфликты и ограничения --');
  await expectError(() => pool.query('INSERT INTO demo_users (id, name) VALUES (1, ?)', ['Дубликат']));
  await expectError(() => pool.query('INSERT INTO demo_users (id, name) VALUES (2, NULL)'));
  await expectError(() => pool.query('INSERT INTO demo_notes (user_id, note) VALUES (999, ?)', ['сирота']));
}

// ---------- 2. Ошибки пула ----------
async function demoPoolErrors() {
  console.log('\n=== Обработка ошибок пула ===');
  let notifyLost;
  const lost = new Promise((resolve) => { notifyLost = resolve; });

  const attach = (p) => {
    p.pool.on('error', (err) => console.log(`[POOL ERROR] ${err.code}`));          // слушатель на самом пуле
    p.pool.on('connection', (conn) => {
      conn.on('error', (err) => {                                                  // глобальный лог ошибок
        console.log(`[POOL ERROR] ${err.code}`);
        if (err.fatal) notifyLost(err);
      });
    });
  };

  let pool = createPool({ connectionLimit: 3 });
  attach(pool);

  const first = await pool.getConnection();
  const threadId = first.connection.threadId;
  first.release();                                                                  // соединение простаивает в пуле

  const killer = await createConnection();
  await killer.query(`KILL CONNECTION ${threadId}`);                                // имитация обрыва
  await killer.end();

  const err = await Promise.race([lost, sleep(2000).then(() => null)]);
  if (err) {
    console.log('[POOL] Пересоздание пула...');                                     // пересоздание при критической ошибке
    await pool.end().catch(() => {});
    pool = createPool({ connectionLimit: 3 });
    attach(pool);
  } else {
    console.log('(событие error не пришло: mysql2 сам убрал оборванное соединение из пула)');
  }
  const [[{ ok }]] = await pool.query('SELECT 1 AS ok');
  console.log(`✔ Пул работает, запрос выполнен: ${ok}`);
  await pool.end();
}

// ---------- 3. Потоки ----------
async function ensureBigData(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS big_data (
    id INT AUTO_INCREMENT PRIMARY KEY,
    payload VARCHAR(200) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM big_data');
  if (total >= TOTAL_ROWS) return;

  await pool.query('TRUNCATE TABLE big_data');
  console.log(`Генерация ${TOTAL_ROWS} записей в big_data...`);
  const started = Date.now();
  const BATCH = 5000;
  for (let from = 0; from < TOTAL_ROWS; from += BATCH) {
    const rows = [];
    for (let i = from; i < Math.min(from + BATCH, TOTAL_ROWS); i++) {
      rows.push([`row-${i + 1}-${'x'.repeat(150)}`]);
    }
    await pool.query('INSERT INTO big_data (payload) VALUES ?', [rows]);
  }
  console.log(`✔ Данные сгенерированы за ${((Date.now() - started) / 1000).toFixed(1)} сек`);
}

async function demoStream(pool) {
  console.log('\n=== Потоковый запрос ===');
  await ensureBigData(pool);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM big_data');
  console.log(`Чтение ${total} записей...`);

  const connection = await pool.getConnection();
  const memStream = trackMemory();
  const started = Date.now();
  let received;
  try {
    received = await new Promise((resolve, reject) => {
      const marks = [0.1, 0.5, 1].map((p) => Math.round(total * p));
      let count = 0;
      const stream = connection.connection.query('SELECT * FROM big_data').stream({ highWaterMark: 500 });
      stream.on('data', () => {
        count++;
        if (count === marks[0]) {
          console.log(`[STREAM] Получено: ${count} (${Math.round((count / total) * 100)}%)`);
          marks.shift();
        }
      });
      stream.on('end', () => resolve(count));
      stream.on('error', reject);
    });
  } finally {
    connection.release();
  }
  const peakStream = memStream.stop();
  console.log(`✔ Обработано ${received} за ${((Date.now() - started) / 1000).toFixed(1)} сек`);
  console.log(`Пик памяти (stream): +${peakStream.toFixed(0)} МБ`);

  console.log('\nСравнение: SELECT целиком');
  const memFull = trackMemory();
  const [rows] = await pool.query('SELECT * FROM big_data');
  const peakFull = memFull.stop();
  console.log(`✔ Загружено строк: ${rows.length}, пик памяти: +${peakFull.toFixed(0)} МБ`);
  console.log(`.stream() использует примерно в ${(peakFull / Math.max(peakStream, 1)).toFixed(1)} раз меньше памяти`);
}

// ---------- 4. Транзакции ----------
async function runTransaction(pool, title, rows) {
  console.log(`\n-- ${title} --`);
  const connection = await pool.getConnection();
  let step = 0;
  try {
    console.log('Начало транзакции');
    await connection.beginTransaction();
    for (const [code, name] of rows) {
      step++;
      try {
        await connection.query('INSERT INTO tx_demo (code, title) VALUES (?, ?)', [code, name]);
        console.log(`✔ INSERT ${step} выполнен`);
      } catch (err) {
        console.log(`✖ INSERT ${step} не выполнен (${err.code === 'ER_DUP_ENTRY' ? 'дубликат' : err.code})`);
        throw err;
      }
    }
    await connection.commit();
    console.log('✔ COMMIT выполнен');
  } catch {
    await connection.rollback();
    console.log('Rollback выполнен');
  } finally {
    connection.release();                         // обязательно возвращаем соединение в пул
    console.log('Соединение возвращено в пул');
  }
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM tx_demo');
  console.log(`Записей в tx_demo: ${n}`);
}

async function demoTransactions(pool) {
  console.log('\n=== Транзакция ===');
  await pool.query('DROP TABLE IF EXISTS tx_demo');
  await pool.query(`CREATE TABLE tx_demo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    title VARCHAR(50)
  ) ENGINE=InnoDB`);
  await runTransaction(pool, 'Успешная транзакция', [['A1', 'один'], ['A2', 'два'], ['A3', 'три']]);
  await runTransaction(pool, 'Транзакция с откатом', [['B1', 'один'], ['B2', 'два'], ['A1', 'дубликат']]);
}

async function main() {
  if (!config.db.password) {
    console.error('✖ Не задан DB_PASSWORD: создайте файл lab22/.env');
    process.exit(1);
  }
  const pool = createPool();
  try {
    if (wants('errors')) { await setupDemoTables(pool); await demoErrors(pool); }
    if (wants('pool')) await demoPoolErrors();
    if (wants('stream')) await demoStream(pool);
    if (wants('tx')) await demoTransactions(pool);
  } catch (err) {
    console.error(`\n✖ [${err.code || err.name}] ${describeError(err, config.db)}`);
    process.exitCode = 1;
  } finally {
    await pool.end().catch(() => {});
  }
}

main();