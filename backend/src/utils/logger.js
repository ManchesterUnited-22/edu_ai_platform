import pino from 'pino';

const env = process.env.NODE_ENV;
const logger = pino({
  level: process.env.LOG_LEVEL ?? (env === 'test' ? 'silent' : 'info'),
  redact: ['req.headers.authorization', 'req.headers.cookie'],
  ...(env !== 'production' && env !== 'test' ? { transport: { target: 'pino-pretty' } } : {}),
});

export default logger;
