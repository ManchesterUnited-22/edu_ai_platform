import crypto from 'node:crypto';
import prisma from '../config/db.js';
import { hashPassword, verifyPassword } from '../utils/hash.js';
import { sendLoginApprovalEmail } from './email.js';

const randomToken = () => crypto.randomBytes(32).toString('hex');
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const randomCode = () => String(crypto.randomInt(100000, 1000000));
const deviceLabel = (userAgent = '') => userAgent.slice(0, 180);

export async function createLoginChallenge({ user, ipAddress, userAgent }) {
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
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  await sendLoginApprovalEmail({
    email: user.email,
    fullName: user.fullName,
    approvalToken: token,
    code,
    ipAddress,
    userAgent,
  });
  return { challengeId: challenge.id, challengeToken: token };
}

export const findChallenge = (token) => prisma.loginChallenge.findUnique({
  where: { tokenHash: hashToken(token) },
  include: { user: true },
});

export const approveChallenge = async (token, action) => {
  const challenge = await findChallenge(token);
  if (!challenge || challenge.expiresAt < new Date() || challenge.status !== 'pending') return false;
  await prisma.loginChallenge.update({
    where: { id: challenge.id },
    data: { status: action === 'approve' ? 'approved' : 'rejected', approvedAt: action === 'approve' ? new Date() : null },
  });
  return true;
};

export async function consumeChallenge({ token, code, rememberDevice, ipAddress, userAgent }) {
  const challenge = await findChallenge(token);
  if (!challenge || challenge.expiresAt < new Date() || challenge.status !== 'approved') return null;
  if (!(await verifyPassword(code, challenge.codeHash))) return null;
  const claimed = await prisma.loginChallenge.updateMany({
    where: { id: challenge.id, status: 'approved' },
    data: { status: 'used', usedAt: new Date() },
  });
  if (claimed.count !== 1) return null;
  let trustedDeviceToken;
  if (rememberDevice) {
    trustedDeviceToken = randomToken();
    await prisma.trustedDevice.create({
      data: {
        userId: challenge.userId,
        tokenHash: hashToken(trustedDeviceToken),
        label: deviceLabel(userAgent),
        ipAddress,
        userAgent,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  }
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
