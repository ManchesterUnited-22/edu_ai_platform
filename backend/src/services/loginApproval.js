import crypto from 'node:crypto';
import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { hashPassword, verifyPassword } from '../utils/hash.js';
import { sendLoginApprovalEmail } from './email.js';
import logger from '../utils/logger.js';

export const MAX_OTP_ATTEMPTS = 5;
const OTP_TTL_MS = 10 * 60 * 1000;
const TRUSTED_DEVICE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const randomToken = () => crypto.randomBytes(32).toString('hex');
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const randomCode = () => String(crypto.randomInt(100000, 1000000));
const deviceLabel = (userAgent = '') => userAgent.slice(0, 180);

// Dọn dữ liệu cũ (không chặn request, lỗi thì bỏ qua)
const purgeOldRecords = () => {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  prisma.loginChallenge.deleteMany({ where: { expiresAt: { lt: dayAgo } } }).catch(() => {});
  prisma.trustedDevice.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});
};

export async function createLoginChallenge({ user, ipAddress, userAgent }) {
  purgeOldRecords();
  // Mã mới thay thế mọi mã cũ chưa dùng của tài khoản này
  await prisma.loginChallenge.updateMany({
    where: { userId: user.id, status: 'pending' },
    data: { status: 'expired' },
  });

  const token = randomToken();
  const code = randomCode();
  const challenge = await prisma.loginChallenge.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      codeHash: await hashPassword(code),
      ipAddress,
      userAgent,
      deviceLabel: deviceLabel(userAgent),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });

  try {
    await sendLoginApprovalEmail({
      email: user.email,
      fullName: user.fullName,
      code,
      ipAddress,
      userAgent,
    });
  } catch (error) {
    logger.error({ err: error }, 'Không gửi được email OTP đăng nhập');
    await prisma.loginChallenge.delete({ where: { id: challenge.id } }).catch(() => {});
    throw new AppError(
      'Không gửi được email mã OTP. Vui lòng thử lại sau hoặc liên hệ quản trị viên.',
      503,
      'EMAIL_SEND_FAILED',
    );
  }
  return { challengeId: challenge.id, challengeToken: token };
}

export const findChallenge = (token) => prisma.loginChallenge.findUnique({
  where: { tokenHash: hashToken(token) },
  include: { user: true },
});

export async function createTrustedDevice({ userId, ipAddress, userAgent }) {
  const token = randomToken();
  await prisma.trustedDevice.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      label: deviceLabel(userAgent),
      ipAddress,
      userAgent,
      expiresAt: new Date(Date.now() + TRUSTED_DEVICE_TTL_MS),
    },
  });
  return token;
}

export async function consumeChallenge({ token, code, rememberDevice, ipAddress, userAgent }) {
  const challenge = await findChallenge(token);
  if (!challenge || challenge.status !== 'pending' || challenge.expiresAt < new Date()) return null;
  if (challenge.user.status !== 'active') return null;

  // Trừ trước một lượt thử (nguyên tử) để không thể thử song song vượt giới hạn MAX_OTP_ATTEMPTS
  const reserved = await prisma.loginChallenge.updateMany({
    where: { id: challenge.id, status: 'pending', attempts: { lt: MAX_OTP_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (reserved.count !== 1) return null;

  if (!(await verifyPassword(code, challenge.codeHash))) return null;

  const claimed = await prisma.loginChallenge.updateMany({
    where: { id: challenge.id, status: 'pending' },
    data: { status: 'used', usedAt: new Date() },
  });
  if (claimed.count !== 1) return null;

  const trustedDeviceToken = rememberDevice
    ? await createTrustedDevice({ userId: challenge.userId, ipAddress, userAgent })
    : undefined;
  return { user: challenge.user, trustedDeviceToken };
}

export async function isTrustedDevice(userId, token) {
  if (!token) return false;
  const device = await prisma.trustedDevice.findFirst({
    where: { userId, tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
  });
  if (!device) return false;
  await prisma.trustedDevice.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } });
  return true;
}