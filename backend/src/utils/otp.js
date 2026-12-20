import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

export function generateOtpCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

export async function hashOtp(code) {
  return bcrypt.hash(code, SALT_ROUNDS);
}

export async function verifyOtp(code, codeHash) {
  return bcrypt.compare(code, codeHash);
}

export function generateResetToken() {
  return crypto.randomBytes(32).toString('hex');
}