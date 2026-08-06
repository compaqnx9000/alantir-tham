import dotenv from 'dotenv';
dotenv.config();

import { triggerAreaEntryNow } from '../src/modules/simulation/simulator.service';
import { pool } from '../src/db';

async function main() {
  const result = await triggerAreaEntryNow();
  console.log('trigger:', result);

  const alerts = await pool.query(
    `SELECT a.status, r.name AS rule_name, e.description, a.created_at
     FROM alerts a
     JOIN alert_rules r ON r.id = a.rule_id
     JOIN events e ON e.id = a.event_id
     ORDER BY a.created_at DESC
     LIMIT 5`
  );
  console.log('alerts:', alerts.rows);
  await pool.end();
}

main().catch(async (err) => {
  console.error('FAILED:', err.message);
  await pool.end();
  process.exit(1);
});
