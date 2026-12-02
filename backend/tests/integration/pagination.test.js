import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

const mockUserFindMany = jest.fn();
const mockUserCount = jest.fn();
const mockClassFindMany = jest.fn();
const mockDocumentFindMany = jest.fn();
const mockPublicUser = jest.fn((user) => ({ id: user.id }));

jest.unstable_mockModule('../../src/config/db.js', () => ({
  default: {
    user: { findMany: mockUserFindMany, count: mockUserCount },
    class: { findMany: mockClassFindMany },
    document: { findMany: mockDocumentFindMany },
  },
}));
jest.unstable_mockModule('../../src/controllers/auth.controller.js', () => ({
  publicUser: mockPublicUser,
}));
jest.unstable_mockModule('../../src/services/email.js', () => ({
  sendTeacherReviewEmail: jest.fn(),
}));
jest.unstable_mockModule('../../src/jobs/documentQueue.js', () => ({
  enqueueDocument: jest.fn(),
}));
jest.unstable_mockModule('../../src/services/rag/vectorStore.js', () => ({
  deleteByDocument: jest.fn(),
}));
jest.unstable_mockModule('../../src/utils/files.js', () => ({
  removeUploadedFile: jest.fn(),
  resolveUploadPath: jest.fn(),
}));

const { listTeachers } = await import('../../src/controllers/admin.controller.js');
const { listClasses } = await import('../../src/controllers/class.controller.js');
const { listDocuments } = await import('../../src/controllers/document.controller.js');

const app = express();
app.get('/teachers', listTeachers);
app.get(
  '/classes',
  (req, res, next) => {
    req.user = { id: 'teacher-1', role: 'teacher' };
    next();
  },
  listClasses,
);
app.get(
  '/documents',
  (req, res, next) => {
    req.user = { id: 'teacher-1', role: 'teacher' };
    req.classRecord = { id: 'class-1' };
    next();
  },
  listDocuments,
);

beforeEach(() => {
  jest.clearAllMocks();
  mockUserFindMany.mockResolvedValue([{ id: 'teacher-1' }]);
  mockUserCount.mockResolvedValue(1);
  mockClassFindMany.mockResolvedValue([{ id: 'class-1' }]);
  mockDocumentFindMany.mockResolvedValue([{ id: 'document-1' }]);
});

test('paginates teacher listing and reports the total without changing its response shape', async () => {
  const res = await request(app).get('/teachers?page=2&pageSize=10');

  expect(mockUserFindMany).toHaveBeenCalledWith({
    where: { role: 'teacher' },
    orderBy: { createdAt: 'desc' },
    skip: 10,
    take: 10,
  });
  expect(mockUserCount).toHaveBeenCalledWith({ where: { role: 'teacher' } });
  expect(res.headers['x-total-count']).toBe('1');
  expect(res.body).toEqual({ teachers: [{ id: 'teacher-1' }] });
});

test.each([
  ['/classes', mockClassFindMany, { classes: [{ id: 'class-1' }] }],
  ['/documents', mockDocumentFindMany, { documents: [{ id: 'document-1' }] }],
])('%s applies pagination and retains its response shape', async (path, findMany, body) => {
  const res = await request(app).get(`${path}?page=2&pageSize=10`);

  expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10 }));
  expect(res.body).toEqual(body);
});
