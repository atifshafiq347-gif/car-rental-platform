/**
 * Live API smoke tests for a running backend backed by seeded MongoDB data.
 * Usage: API_BASE_URL=http://127.0.0.1:5000/api npm run test:smoke
 */
import assert from 'node:assert/strict';

const baseUrl = (process.env.API_BASE_URL || 'http://127.0.0.1:5000/api').replace(/\/$/, '');
let passed = 0;

async function request(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  let data;
  try { data = await response.json(); } catch { data = null; }
  return { response, data };
}

async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

await check('API health endpoint', async () => {
  const { response, data } = await request('/health');
  assert.equal(response.status, 200);
  assert.equal(data?.status, 'OK');
});

await check('Public car listing responds successfully', async () => {
  const { response, data } = await request('/cars');
  assert.equal(response.status, 200, JSON.stringify(data));
  assert.ok(data && typeof data === 'object');
});

await check('Invalid login is rejected', async () => {
  const { response } = await request('/auth/login/request-otp', {
    method: 'POST', body: { email: 'invalid@example.com', password: 'not-the-password' },
  });
  assert.equal(response.status, 401);
});

await check('Password-only login is retired', async () => {
  const { response, data } = await request('/auth/login', {
    method: 'POST', body: { email: 'admin@example.com', password: 'not-the-password' },
  });
  assert.equal(response.status, 410);
  assert.equal(data?.code, 'OTP_REQUIRED');
});

await check('Admin dashboard is protected from anonymous requests', async () => {
  const { response } = await request('/admin/dashboard');
  assert.equal(response.status, 401);
});

console.log(`\n${passed}/5 smoke checks passed against ${baseUrl}`);
if (process.exitCode) process.exit(process.exitCode);
