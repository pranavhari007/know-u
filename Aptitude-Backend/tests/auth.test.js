const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { randomBytes, randomUUID } = require('node:crypto');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');

let mongoServer;
let server;
let baseUrl;
const studentEmail = `student-${randomUUID()}@example.test`;
const studentPassword = randomBytes(32).toString('base64url');

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  await User.init();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}/api`;
      resolve();
    });
  });
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await disconnectDB();
  if (mongoServer) await mongoServer.stop();
});

async function post(path, body) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function registration(overrides = {}) {
  return {
    name: 'KnowU Test Student',
    email: studentEmail,
    password: studentPassword,
    confirmPassword: studentPassword,
    targetExam: 'GATE Aptitude',
    college: 'KnowU University',
    ...overrides,
  };
}

describe('authentication API', () => {
  it('registers a student, normalizes email, and stores only a password hash', async () => {
    const response = await post('/auth/register', registration({ role: 'admin' }));
    assert.equal(response.status, 201);
    const payload = await response.json();
    assert.equal(payload.data.user.email, studentEmail);
    assert.equal(payload.data.user.role, 'student');
    assert.equal(payload.data.user.targetExam, 'GATE Aptitude');
    assert.equal(payload.data.user.college, 'KnowU University');
    assert.equal(payload.data.user.passwordHash, undefined);
    assert.ok(payload.data.token);

    const stored = await User.findOne({ email: studentEmail }).select('+passwordHash');
    assert.ok(stored.passwordHash);
    assert.notEqual(stored.passwordHash, studentPassword);
    assert.equal(await stored.comparePassword(studentPassword), true);
  });

  it('rejects duplicate accounts and invalid email addresses', async () => {
    const duplicate = await post('/auth/register', registration({ email: ` ${studentEmail.toUpperCase()} ` }));
    assert.equal(duplicate.status, 409);

    const invalidEmail = await post('/auth/register', registration({ email: 'not-an-email' }));
    assert.equal(invalidEmail.status, 400);
  });

  it('logs in case-insensitively and rejects a wrong password or unknown email', async () => {
    const good = await post('/auth/login', { email: `  ${studentEmail.toUpperCase()} `, password: studentPassword });
    assert.equal(good.status, 200);
    const result = await good.json();
    assert.equal(result.data.user.role, 'student');
    assert.ok(result.data.token);

    const wrongPassword = await post('/auth/login', { email: studentEmail, password: randomBytes(32).toString('base64url') });
    assert.equal(wrongPassword.status, 401);
    const unknownEmail = await post('/auth/login', { email: `unknown-${randomUUID()}@example.test`, password: studentPassword });
    assert.equal(unknownEmail.status, 401);
  });

  it('accepts valid JWTs, rejects invalid JWTs, and denies student access to admin APIs', async () => {
    const login = await post('/auth/login', { email: studentEmail, password: studentPassword });
    const token = (await login.json()).data.token;

    const me = await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).data.user.email, studentEmail);

    const invalidMe = await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: 'Bearer invalid.jwt.token' } });
    assert.equal(invalidMe.status, 401);

    const forbidden = await fetch(`${baseUrl}/admin/overview`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(forbidden.status, 403);
  });

  it('preserves login for existing admin role accounts', async () => {
    const adminEmail = `admin-${randomUUID()}@example.test`;
    const adminPassword = randomBytes(32).toString('base64url');
    await User.create({ name: 'Existing KnowU Admin', email: adminEmail, passwordHash: adminPassword, role: 'admin' });
    const response = await post('/auth/login', { email: adminEmail.toUpperCase(), password: adminPassword });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.user.role, 'admin');
  });

  it('requires a matching confirmation password during public registration', async () => {
    const mismatchEmail = `mismatch-${randomUUID()}@example.test`;
    const response = await post('/auth/register', registration({
      email: mismatchEmail,
      confirmPassword: randomBytes(32).toString('base64url'),
    }));
    assert.equal(response.status, 400);
    assert.equal(await User.exists({ email: mismatchEmail }), null);
  });
});
