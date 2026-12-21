import express from 'express';
import { randomUUID } from 'node:crypto';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import prisma from './config/db.js';
import { chromaClient } from './config/chroma.js';
import routes from './routes/index.js';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import logger from './utils/logger.js';


const app = express();
// Chạy sau proxy/load balancer thì đặt TRUST_PROXY (số bước proxy, vd 1) để req.ip là IP thật của người dùng
if (process.env.TRUST_PROXY) {
  app.set('trust proxy', /^\d+$/.test(process.env.TRUST_PROXY) ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY);
}
app.use(helmet());
// CORS_ORIGIN: danh sách origin cách nhau bằng dấu phẩy; mặc định chỉ cho frontend của mình
const allowedOrigins = (process.env.CORS_ORIGIN ?? env.APP_PUBLIC_URL)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    // Request không có Origin (curl, server-to-server, Vite proxy cùng origin) vẫn được qua
    origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use(
  pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incoming = req.headers['x-request-id'];
      const id = typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming)
        ? incoming
        : randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
    autoLogging: { ignore: (req) => req.url === '/health' || req.url === '/ready' },
    customLogLevel: (req, res, err) =>
      err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
  }),
);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const withTimeout = (promise, ms) => {
  let timeout;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error('timeout')), ms);
    }),
  ]).finally(() => clearTimeout(timeout));
};

// Sẵn sàng phục vụ: bắt buộc DB; Chroma chỉ báo trạng thái (mất Chroma thì chỉ hỏi-đáp RAG lỗi)
app.get('/ready', async (req, res) => {
  const results = await Promise.allSettled([
    withTimeout(Promise.resolve().then(() => prisma.$queryRaw`SELECT 1`), 3000),
    withTimeout(Promise.resolve().then(() => chromaClient.heartbeat()), 3000),
  ]);
  const [db, chroma] = results.map((result) => result.status === 'fulfilled');
  return res.status(db ? 200 : 503).json({
    status: db ? 'ok' : 'unavailable',
    checks: { db, chroma },
  });
});


app.use('/api/v1', routes);
app.use((req, res) =>
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy đường dẫn' } }),
);
app.use(errorHandler);

export default app;
