import express from 'express';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/errorHandler.js';

const app = express();
app.use(express.json({ limit: '10b' }));
app.post('/json', (req, res) => res.json(req.body));
app.use(errorHandler);

describe('errorHandler', () => {
  test('JSON sai cú pháp trả 400 BAD_REQUEST', async () => {
    const res = await request(app)
      .post('/json')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'BAD_REQUEST',
      message: 'Dữ liệu gửi lên không hợp lệ (JSON sai cú pháp)',
    });
  });

  test('JSON vượt giới hạn trả 413 PAYLOAD_TOO_LARGE', async () => {
    const res = await request(app)
      .post('/json')
      .set('Content-Type', 'application/json')
      .send('{"payload":"too large"}');

    expect(res.status).toBe(413);
    expect(res.body.error).toEqual({
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Dữ liệu gửi lên quá lớn',
    });
  });
});
