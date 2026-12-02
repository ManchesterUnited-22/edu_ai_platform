import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { createQaDailyQuota } from '../../src/middlewares/qaDailyQuota.js';
import { errorHandler } from '../../src/middlewares/errorHandler.js';

const now = new Date('2026-12-02T10:00:00.000Z');

afterEach(() => jest.restoreAllMocks());

const createApp = (count, limit = 5) => {
  const prisma = { qaLog: { count } };
  const app = express();
  app.post(
    '/qa',
    (req, res, next) => {
      req.user = { id: 'student-1' };
      next();
    },
    createQaDailyQuota({ prisma, limit, now: () => now }),
    (req, res) => res.json({ ok: true }),
  );
  app.use(errorHandler);
  return app;
};

describe('createQaDailyQuota', () => {
  test('counts questions from the current Vietnam day and reports remaining quota', async () => {
    const count = jest.fn().mockResolvedValue(3);
    const res = await request(createApp(count)).post('/qa');

    expect(count).toHaveBeenCalledWith({
      where: {
        studentId: 'student-1',
        createdAt: { gte: new Date('2026-12-01T17:00:00.000Z') },
      },
    });
    expect(res.status).toBe(200);
    expect(res.headers['x-daily-quota-limit']).toBe('5');
    expect(res.headers['x-daily-quota-remaining']).toBe('2');
  });

  test('blocks exhausted quota and reports seconds until Vietnam midnight', async () => {
    const count = jest.fn().mockResolvedValue(5);
    const res = await request(createApp(count)).post('/qa');

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('DAILY_QUOTA_EXCEEDED');
    expect(res.headers['x-daily-quota-limit']).toBe('5');
    expect(res.headers['x-daily-quota-remaining']).toBe('0');
    expect(res.headers['retry-after']).toBe('25200');
  });

  test('passes database errors to the error handler', async () => {
    const count = jest.fn().mockRejectedValue(new Error('database unavailable'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(createApp(count)).post('/qa');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
  });
});
