const config = require('./config');
const { createConnection } = require('./config/database');
const runner = require('./migrations/runner');
const { describeError } = require('./utils/errors');

async function main() {
  const command = process.argv[2] || 'up';
  const all = process.argv.includes('--all');
  if (!config.db.password) {
    console.error('✖ Не задан DB_PASSWORD: создайте файл lab22/.env');
    process.exit(1);
  }
  const conn = await createConnection({ multipleStatements: true });   // только для доверенных файлов миграций
  try {
    if (command === 'up') {
      const applied = await runner.up(conn);
      if (!applied.length) console.log('Новых миграций нет');
      applied.forEach((n) => console.log(`✔ Применена миграция: ${n}`));
    } else if (command === 'rollback') {
      const rolled = await runner.rollback(conn, { all });
      if (!rolled.length) console.log('Откатывать нечего');
      rolled.forEach((n) => console.log(`✔ Откат миграции: ${n}`));
    } else if (command === 'status') {
      (await runner.status(conn)).forEach((m) =>
        console.log(`${m.appliedAt ? '✔ применена ' : '✖ ожидает  '} ${m.name}${m.appliedAt ? `  (${m.appliedAt.toISOString()})` : ''}`));
    } else {
      console.error(`Неизвестная команда: ${command} (up | rollback | status)`);
      process.exitCode = 1;
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error(`✖ [${err.code || err.name}] ${describeError(err, config.db)}`);
  process.exit(1);
});