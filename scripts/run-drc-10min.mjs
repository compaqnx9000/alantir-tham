#!/usr/bin/env node
/**
 * Trigger DRC 10-min COP scenario against a running backend.
 * Usage: node scripts/run-drc-10min.mjs [fast|realtime] [baseUrl]
 * Env: SA_USER SA_PASS (default admin/admin123)
 */
const mode = process.argv[2] === 'realtime' ? 'realtime' : 'fast';
const base = (process.argv[3] || process.env.SA_API || 'http://127.0.0.1:4000').replace(/\/$/, '');
const user = process.env.SA_USER || 'admin';
const pass = process.env.SA_PASS || 'admin123';

async function main() {
  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user, password: pass }),
  });
  const login = await loginRes.json();
  if (!loginRes.ok || !login.token) {
    console.error('login failed', login);
    process.exit(1);
  }
  const res = await fetch(`${base}/api/simulation/drc-10min`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${login.token}`,
    },
    body: JSON.stringify({ mode }),
  });
  const body = await res.json();
  console.log(JSON.stringify(body, null, 2));
  if (!res.ok && res.status !== 202) process.exit(1);
  console.log(
    mode === 'fast'
      ? '\nFast mode: ~90s. Watch globe + duty desk + telemetry.'
      : '\nRealtime: 10 wall-clock minutes.'
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
