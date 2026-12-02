import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { createUsageQuota } from '../../src/middlewares/usageQuota.js';
import { errorHandler } from '../../src/middlewares/errorHandler.js';

const now = new Date('2026-12-02T10:00:00.000Z');

afterEach(() => jest.restoreAllMocks());

const createApp = (aiUsage, limit = 2) => {
  const app = express();
  app.post(
    '/socratic',
    (req, res, next) => {
      req.user = { id: 'student-1' };
      next();
    },
    createUsageQuota(
      { kind: 'socratic', limit, label: 'gia sư Socratic' },
      { prisma: { aiUsage }, now: () => now },
    ),
    (req, res) => res.json({ ok: true }),
  );
  app.use(errorHandler);
  return app;
};

describe('createUsageQuota', () => {
  test('records an allowed usage before proceeding and reports remaining quota', async () => {
    const aiUsage = {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({}),
    };
    const res = await request(createApp(aiUsage)).post('/socratic');

    expect(aiUsage.count).toHaveBeenCalledWith({
      where: {
        userId: 'student-1',
        kind: 'socratic',
        createdAt: { gte: new Date('2026-12-01T17:00:00.000Z') },
      },
    });
    expect(aiUsage.create).toHaveBeenCalledWith({
      data: { userId: 'student-1', kind: 'socratic' },
    });
    expect(res.status).toBe(200);
    expect(res.headers['x-daily-quota-limit']).toBe('2');
    expect(res.headers['x-daily-quota-remaining']).toBe('1');
  });

  test('blocks exhausted usage without recording another event', async () => {
    const aiUsage = {
      count: jest.fn().mockResolvedValue(2),
      create: jest.fn(),
    };
    const res = await request(createApp(aiUsage)).post('/socratic');

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('DAILY_QUOTA_EXCEEDED');
    expect(res.headers['x-daily-quota-limit']).toBe('2');
    expect(res.headers['x-daily-quota-remaining']).toBe('0');
    expect(res.headers['retry-after']).toBe('25200');
    expect(aiUsage.create).not.toHaveBeenCalled();
  });

  test('returns an error if usage cannot be recorded', async () => {
    const aiUsage = {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockRejectedValue(new Error('database unavailable')),
    };
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(createApp(aiUsage)).post('/socratic');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
  });
});
