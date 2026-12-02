import { jest } from '@jest/globals';
import { AppError } from '../../src/utils/AppError.js';

const mockFindUnique = jest.fn();
const mockUserUpdate = jest.fn();
const mockTrustedDeviceDeleteMany = jest.fn();
const mockHashPassword = jest.fn();
const mockVerifyPassword = jest.fn();
const mockSignAccessToken = jest.fn();
const mockTx = {
  user: { update: mockUserUpdate },
  trustedDevice: { deleteMany: mockTrustedDeviceDeleteMany },
};
const mockPrisma = {
  user: { findUnique: mockFindUnique },
  $transaction: jest.fn(async (callback) => callback(mockTx)),
};

jest.unstable_mockModule('../../src/config/db.js', () => ({ default: mockPrisma }));
jest.unstable_mockModule('../../src/utils/hash.js', () => ({
  burnPasswordCheck: jest.fn(),
  hashPassword: mockHashPassword,
  verifyPassword: mockVerifyPassword,
}));
jest.unstable_mockModule('../../src/utils/jwt.js', () => ({
  signAccessToken: mockSignAccessToken,
}));
jest.unstable_mockModule('../../src/services/loginApproval.js', () => ({
  consumeChallenge: jest.fn(),
  createLoginChallenge: jest.fn(),
  isTrustedDevice: jest.fn(),
}));

const { changePassword, logoutAll } = await import('../../src/controllers/auth.controller.js');

const createResponse = () => ({
  statusCode: 200,
  body: undefined,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
  send() {
    return this;
  },
});

beforeEach(() => {
  mockFindUnique.mockResolvedValue({
    id: 'user-1',
    passwordHash: 'old-hash',
  });
  mockVerifyPassword.mockResolvedValue(true);
  mockHashPassword.mockResolvedValue('new-hash');
  mockSignAccessToken.mockReturnValue('new-access-token');
  mockUserUpdate.mockResolvedValue({
    id: 'user-1',
    email: 'user@example.com',
    role: 'student',
    tokenVersion: 1,
  });
  mockTrustedDeviceDeleteMany.mockResolvedValue({ count: 2 });
  mockPrisma.$transaction.mockImplementation(async (callback) => callback(mockTx));
});

afterEach(() => {
  jest.clearAllMocks();
});

test('changes password, revokes trusted devices, and returns a replacement token', async () => {
  const req = {
    user: { id: 'user-1' },
    body: { currentPassword: 'old-password', newPassword: 'new-password' },
  };
  const res = createResponse();
  const errors = [];

  await changePassword(req, res, (error) => errors.push(error));

  expect(errors).toEqual([]);
  expect(mockUserUpdate).toHaveBeenCalledWith({
    where: { id: 'user-1' },
    data: { passwordHash: 'new-hash', tokenVersion: { increment: 1 } },
  });
  expect(mockTrustedDeviceDeleteMany).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
  expect(mockSignAccessToken).toHaveBeenCalledWith(expect.objectContaining({ tokenVersion: 1 }));
  expect(res.body).toEqual({ accessToken: 'new-access-token' });
});

test('rejects an incorrect current password without updating the user', async () => {
  mockVerifyPassword.mockResolvedValue(false);
  const res = createResponse();
  const errors = [];

  await changePassword(
    { user: { id: 'user-1' }, body: { currentPassword: 'wrong', newPassword: 'new-password' } },
    res,
    (error) => errors.push(error),
  );

  expect(errors[0]).toBeInstanceOf(AppError);
  expect(errors[0]).toMatchObject({ statusCode: 400, code: 'WRONG_CURRENT_PASSWORD' });
  expect(mockPrisma.$transaction).not.toHaveBeenCalled();
});

test('logout all increments token version and removes trusted devices', async () => {
  const res = createResponse();
  const errors = [];

  await logoutAll({ user: { id: 'user-1' } }, res, (error) => errors.push(error));

  expect(errors).toEqual([]);
  expect(mockUserUpdate).toHaveBeenCalledWith({
    where: { id: 'user-1' },
    data: { tokenVersion: { increment: 1 } },
  });
  expect(mockTrustedDeviceDeleteMany).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
  expect(res.statusCode).toBe(204);
});
