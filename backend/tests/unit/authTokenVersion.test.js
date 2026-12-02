import { jest } from '@jest/globals';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '../../src/config/env.js';
import { errorHandler } from '../../src/middlewares/errorHandler.js';

const mockFindUnique = jest.fn();
const mockPrisma = {
  user: { findUnique: mockFindUnique },
  securityEvent: { create: jest.fn() },
};

jest.unstable_mockModule('../../src/config/db.js', () => ({ default: mockPrisma }));
const { authenticate } = await import('../../src/middlewares/auth.js');

const app = express();
app.get('/secure', authenticate, (req, res) => res.json({ id: req.user.id }));
app.use(errorHandler);

const tokenFor = (payload) => jwt.sign(payload, env.JWT_SECRET, { algorithm: 'HS256' });

beforeEach(() => {
  mockFindUnique.mockResolvedValue({
    id: 'user-1',
    email: 'user@example.com',
    fullName: 'Test User',
    role: 'student',
    status: 'active',
    tokenVersion: 0,
    mfaEnabled: false,
    verificationLevel: 'basic',
    teacherType: null,
    teacherBio: null,
    teacherSubjects: null,
    teacherExperienceYears: null,
    institutionEmail: null,
    createdAt: new Date(),
  });
});

test('accepts a legacy token without tv when the stored version is zero', async () => {
  const res = await request(app)
    .get('/secure')
    .set('Authorization', `Bearer ${tokenFor({ sub: 'user-1' })}`);

  expect(res.status).toBe(200);
  expect(res.body.id).toBe('user-1');
});

test('rejects a token after its token version has been revoked', async () => {
  mockFindUnique.mockResolvedValueOnce({
    id: 'user-1',
    email: 'user@example.com',
    fullName: 'Test User',
    role: 'student',
    status: 'active',
    tokenVersion: 1,
  });

  const res = await request(app)
    .get('/secure')
    .set('Authorization', `Bearer ${tokenFor({ sub: 'user-1', tv: 0 })}`);

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('INVALID_TOKEN');
});
