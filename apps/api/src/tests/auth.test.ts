import request from 'supertest';
import { app } from '../index';
import { prisma } from '../lib/prisma';

beforeAll(async () => {
  await prisma.$connect();
  // Clear test users
  await prisma.user.deleteMany({ where: { email: { endsWith: '@test.example.com' } } });
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: '@test.example.com' } } });
  await prisma.$disconnect();
});

describe('Auth API', () => {
  const testUser = {
    email: `user_${Date.now()}@test.example.com`,
    name: 'Test User',
    password: 'securepassword123',
  };

  let accessToken: string;

  describe('POST /api/auth/register', () => {
    it('creates a new user', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(testUser.email);
      expect(res.body.data.accessToken).toBeDefined();
      accessToken = res.body.data.accessToken;
    });

    it('rejects duplicate email', async () => {
      await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(409);
    });

    it('validates email format', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ ...testUser, email: 'invalid' })
        .expect(400);
    });

    it('validates password length', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ ...testUser, email: 'new@test.example.com', password: 'short' })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with correct credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      expect(res.body.data.accessToken).toBeDefined();
    });

    it('rejects wrong password', async () => {
      await request(app)
        .post('/api/auth/login')
        .send({ email: testUser.email, password: 'wrongpassword' })
        .expect(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns user profile with valid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body.data.email).toBe(testUser.email);
    });

    it('returns 401 without token', async () => {
      await request(app).get('/api/auth/me').expect(401);
    });
  });
});
