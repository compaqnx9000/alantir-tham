const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

async function main() {
  const sqlPath = path.resolve(
    __dirname,
    '../../database/migrations/008_create_ontology.sql'
  );
  const sql = fs.readFileSync(sqlPath, 'utf8');
  const client = new Client({
    connectionString:
      process.env.DATABASE_URL || 'postgres://sa:sa123@localhost:5432/sa',
  });
  await client.connect();
  await client.query(sql);
  const r = await client.query(
    `SELECT tablename FROM pg_tables
     WHERE schemaname = 'public'
       AND tablename IN ('objects','object_aliases','object_links','observations')
     ORDER BY tablename`
  );
  console.log(
    'OK tables:',
    r.rows.map((x) => x.tablename).join(', ')
  );
  await client.end();
}

main().catch((err) => {
  console.error('FAIL', err.message);
  process.exit(1);
});
