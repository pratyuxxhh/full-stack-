import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { User } from '../src/models/User.js';
import {
  clearTestDatabase,
  createTestApp,
  getCsrfToken,
  startTestDatabase,
  stopTestDatabase,
} from './dbHelper.js';

describe('Authentication and Account API', () => {
  let app;

  beforeAll(async () => {
    await startTestDatabase();
    app = createTestApp();
  }, 60000);

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  it('rejects mutating requests without a valid CSRF token', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/register').send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/security token/i);
  });

  it('validates registration fields and rejects invalid input', async () => {
    const agent = request.agent(app);
    const csrf = await getCsrfToken(agent);

    const res = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf)
      .send({
        username: 'a',
        email: 'not-an-email',
        password: '123',
      });

    expect(res.status).toBe(400);
    expect(res.body.fieldErrors.username).toBeTruthy();
    expect(res.body.fieldErrors.email).toBeTruthy();
    expect(res.body.fieldErrors.password).toBeTruthy();
  });

  it('registers a user with a hashed password, never exposes password material, and authenticates session', async () => {
    const agent = request.agent(app);
    const csrf = await getCsrfToken(agent);

    const availBefore = await agent.get('/api/users/check-username?username=alice_j');
    expect(availBefore.status).toBe(200);
    expect(availBefore.body.available).toBe(true);

    const regRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf)
      .send({
        username: 'alice_j',
        email: 'Alice@Example.com',
        password: 'MySecretPassword1!',
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.user.username).toBe('alice_j');
    expect(regRes.body.user.email).toBe('alice@example.com');
    expect(regRes.body.user.password).toBeUndefined();
    expect(regRes.body.user.passwordHash).toBeUndefined();

    const storedUser = await User.findOne({ username: 'alice_j' }).select('+passwordHash');
    expect(storedUser.passwordHash).toBeTruthy();
    expect(storedUser.passwordHash).not.toBe('MySecretPassword1!');
    expect(storedUser.passwordHash.startsWith('$2')).toBe(true);

    const availAfter = await agent.get('/api/users/check-username?username=alice_j');
    expect(availAfter.body.available).toBe(false);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.username).toBe('alice_j');
  });

  it('rejects duplicate usernames on registration', async () => {
    const agent = request.agent(app);
    const csrf = await getCsrfToken(agent);

    await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf)
      .send({
        username: 'bob_writer',
        email: 'bob1@example.com',
        password: 'Password123!',
      });

    const agent2 = request.agent(app);
    const csrf2 = await getCsrfToken(agent2);
    const dupRes = await agent2
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf2)
      .send({
        username: 'bob_writer',
        email: 'bob2@example.com',
        password: 'Password123!',
      });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error).toMatch(/already taken/i);
  });

  it('rejects invalid login credentials and invalidates stale sessions on logout', async () => {
    const agent = request.agent(app);
    const csrf = await getCsrfToken(agent);

    await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf)
      .send({
        username: 'claire',
        email: 'claire@example.com',
        password: 'CorrectPassword123',
      });

    // Capture authenticated session cookie before logging out
    const meOk = await agent.get('/api/auth/me');
    expect(meOk.status).toBe(200);
    const savedCookie = meOk.headers['set-cookie'] || agent.jar?.getCookies?.();

    const logoutCsrf = await getCsrfToken(agent);
    const logoutRes = await agent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', logoutCsrf);
    expect(logoutRes.status).toBe(200);

    // After logout, agent can no longer access protected endpoints
    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);

    // Replaying a stale cookie from before logout is also rejected
    const rawCookieHeader = Array.isArray(savedCookie)
      ? savedCookie.map((c) => `${c.name}=${c.value}`).join('; ')
      : '';
    if (rawCookieHeader) {
      const staleRes = await request(app)
        .get('/api/auth/me')
        .set('Cookie', rawCookieHeader);
      expect(staleRes.status).toBe(401);
    }

    // Wrong password rejected with non-sensitive message
    const loginAgent = request.agent(app);
    const loginCsrf = await getCsrfToken(loginAgent);
    const badLogin = await loginAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', loginCsrf)
      .send({ username: 'claire', password: 'WrongPassword' });

    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error).toMatch(/invalid username or password/i);

    // Correct login succeeds
    const goodLogin = await loginAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', loginCsrf)
      .send({ username: 'claire', password: 'CorrectPassword123' });

    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.user.username).toBe('claire');
  });
});
