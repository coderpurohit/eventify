import { prisma } from '../src/config/db';
import { api, bearer, createUser, DEFAULT_PASSWORD, resetDatabase } from './helpers';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const validRegistration = { name: 'Asha Verma', email: 'asha@example.com', password: 'Strong1Pass' };

describe('POST /api/auth/register', () => {
  it('registers a user, returns a token and never exposes the password hash', async () => {
    const res = await api().post('/api/auth/register').send(validRegistration);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ name: 'Asha Verma', email: 'asha@example.com', role: 'USER' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password_hash/i);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'asha@example.com' } });
    expect(stored.passwordHash).not.toBe(validRegistration.password); // hashed, not plain text
  });

  it('normalises the email to lower case', async () => {
    const res = await api().post('/api/auth/register').send({ ...validRegistration, email: '  ASHA@Example.COM ' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('asha@example.com');
  });

  it('rejects a duplicate email (case-insensitively) with 409', async () => {
    await api().post('/api/auth/register').send(validRegistration).expect(201);
    const res = await api()
      .post('/api/auth/register')
      .send({ ...validRegistration, email: 'ASHA@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(await prisma.user.count()).toBe(1);
  });

  it('does not let public users choose the admin role', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ ...validRegistration, role: 'ADMIN' });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('USER');
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: validRegistration.email } });
    expect(stored.role).toBe('USER');
  });

  it.each([
    ['a weak password', { password: 'short1' }],
    ['a password without a number', { password: 'onlyletters' }],
    ['an invalid email', { email: 'not-an-email' }],
    ['a missing name', { name: '' }],
  ])('rejects %s with 400', async (_label, override) => {
    const res = await api()
      .post('/api/auth/register')
      .send({ ...validRegistration, ...override });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.user.count()).toBe(0);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const user = await createUser({ email: 'login@example.com' });
    const res = await api().post('/api/auth/login').send({ email: 'login@example.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.id).toBe(user.id);
  });

  it('rejects a wrong password with 401', async () => {
    await createUser({ email: 'login@example.com' });
    const res = await api().post('/api/auth/login').send({ email: 'login@example.com', password: 'WrongPass1' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('gives the same error for an unknown email, so accounts cannot be enumerated', async () => {
    await createUser({ email: 'login@example.com' });
    const wrongPassword = await api().post('/api/auth/login').send({ email: 'login@example.com', password: 'WrongPass1' });
    const unknownEmail = await api().post('/api/auth/login').send({ email: 'nobody@example.com', password: 'WrongPass1' });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error).toEqual(wrongPassword.body.error);
  });

  it('rejects malformed input with 400', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'bad', password: '' });
    expect(res.status).toBe(400);
  });
});

describe('Protected endpoints', () => {
  it('rejects requests without a token with 401', async () => {
    const res = await api().get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects a garbage token with 401', async () => {
    const res = await api().get('/api/auth/me').set('Authorization', 'Bearer not.a.token');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects a valid token whose user no longer exists', async () => {
    const user = await createUser();
    const headers = bearer(user);
    await prisma.user.delete({ where: { id: user.id } });

    const res = await api().get('/api/auth/me').set(headers);
    expect(res.status).toBe(401);
  });

  it('returns the profile for a valid token', async () => {
    const user = await createUser({ name: 'Profile Person' });
    const res = await api().get('/api/auth/me').set(bearer(user));

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: user.id, name: 'Profile Person', role: 'USER' });
  });
});

describe('Unknown routes and bad JSON', () => {
  it('returns a consistent 404 body', async () => {
    const res = await api().get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, error: { code: 'ROUTE_NOT_FOUND' } });
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});
