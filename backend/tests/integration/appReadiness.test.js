import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

const mockQueryRaw = jest.fn();
const mockHeartbeat = jest.fn();

jest.unstable_mockModule('../../src/config/db.js', () => ({
  default: { $queryRaw: mockQueryRaw },
}));
jest.unstable_mockModule('../../src/config/chroma.js', () => ({
  chromaClient: { heartbeat: mockHeartbeat },
}));
jest.unstable_mockModule('../../src/routes/index.js', () => ({
  default: express.Router(),
}));

const { default: app } = await import('../../src/app.js');

beforeEach(() => {
  mockQueryRaw.mockResolvedValue([{ '?column?': 1 }]);
  mockHeartbeat.mockResolvedValue({ heartbeat: 1 });
});

test('readiness requires the database but reports Chroma independently', async () => {
  mockHeartbeat.mockRejectedValueOnce(new Error('Chroma unavailable'));

  const res = await request(app).get('/ready');

  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok', checks: { db: true, chroma: false } });
});

test('returns 503 when the database check fails', async () => {
  mockQueryRaw.mockRejectedValueOnce(new Error('database unavailable'));

  const res = await request(app).get('/ready');

  expect(res.status).toBe(503);
  expect(res.body).toEqual({ status: 'unavailable', checks: { db: false, chroma: true } });
});

test('uses the not-found JSON response for unknown paths', async () => {
  const res = await request(app).get('/not-a-route');

  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('NOT_FOUND');
});

test('preserves a valid incoming request ID', async () => {
  const res = await request(app).get('/health').set('X-Request-Id', 'request-id-123');

  expect(res.headers['x-request-id']).toBe('request-id-123');
});
