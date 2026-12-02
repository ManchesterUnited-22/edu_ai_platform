import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// Hạn token theo vai trò
const expiresInFor = (role) =>
  ({
    student: env.JWT_EXPIRES_STUDENT,
    parent: env.JWT_EXPIRES_PARENT,
    teacher: env.JWT_EXPIRES_TEACHER,
    admin: env.JWT_EXPIRES_ADMIN,
  })[role] ?? env.JWT_EXPIRES_IN;

export const signAccessToken = (user) =>
  jwt.sign(
    { sub: user.id, email: user.email, role: user.role, tv: user.tokenVersion ?? 0 },
    env.JWT_SECRET,
    { expiresIn: expiresInFor(user.role), algorithm: 'HS256' },
  );

export const verifyAccessToken = (token) =>
  jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });