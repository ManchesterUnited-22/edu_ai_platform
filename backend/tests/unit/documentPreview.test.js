import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

const mockFindUnique = jest.fn();
const mockConvertToHtml = jest.fn();

jest.unstable_mockModule('../../src/config/db.js', () => ({
  default: { document: { findUnique: mockFindUnique } },
}));
jest.unstable_mockModule('../../src/jobs/documentQueue.js', () => ({
  enqueueDocument: jest.fn(),
}));
jest.unstable_mockModule('../../src/services/rag/vectorStore.js', () => ({
  deleteByDocument: jest.fn(),
}));
jest.unstable_mockModule('../../src/utils/files.js', () => ({
  removeUploadedFile: jest.fn(),
  resolveUploadPath: jest.fn(() => 'preview.docx'),
}));
jest.unstable_mockModule('mammoth', () => ({
  default: { convertToHtml: mockConvertToHtml },
}));

const { viewDocumentFile } = await import('../../src/controllers/document.controller.js');
const app = express();
app.get(
  '/documents/:documentId',
  (req, res, next) => {
    req.user = { id: 'teacher-1', role: 'teacher' };
    next();
  },
  viewDocumentFile,
);

beforeEach(() => {
  mockFindUnique.mockResolvedValue({
    id: 'document-1',
    class: { teacherId: 'teacher-1', enrollments: [] },
    publishStatus: 'published',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    filePath: 'document.docx',
  });
  mockConvertToHtml.mockResolvedValue({ value: '<p>Preview</p>' });
});

test.skip('DOCX preview is served with sandbox and nosniff headers', async () => {
  const res = await request(app).get('/documents/document-1');

  expect(res.status).toBe(200);
  expect(res.headers['content-security-policy']).toBe(
    "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",
  );
  expect(res.headers['x-content-type-options']).toBe('nosniff');
  expect(res.headers['content-type']).toMatch(/^text\/html/);
});
