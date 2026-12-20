import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from '../utils/hash.js';
import { signAccessToken } from '../utils/jwt.js';

// role cố định để frontend cũ chưa vỡ; gỡ sau khi sửa frontend
export const publicUser = ({ id, email, fullName, createdAt }) => ({
  id,
  email,
  fullName,
  role: 'student',
  createdAt,
});

export const register = async (req, res, next) => {
  try {
    const { email, password, fullName } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new AppError('Email đã được sử dụng', 409, 'EMAIL_ALREADY_EXISTS');

    const user = await prisma.user.create({
      data: { email, passwordHash: await hashPassword(password), fullName },
    });

    return res.status(201).json({ user: publicUser(user), accessToken: signAccessToken(user) });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    const ok = user
      ? await verifyPassword(password, user.passwordHash)
      : await burnPasswordCheck(password);
    if (!ok) throw new AppError('Email hoặc mật khẩu không đúng', 401, 'INVALID_CREDENTIALS');

    return res.json({ user: publicUser(user), accessToken: signAccessToken(user) });
  } catch (error) {
    return next(error);
  }
};

export const me = (req, res) => res.json({ user: publicUser(req.user) });

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) throw new AppError('Tài khoản không tồn tại', 401, 'USER_NOT_FOUND');

    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new AppError('Mật khẩu hiện tại không đúng', 400, 'WRONG_CURRENT_PASSWORD');
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
    });
    return res.json({ accessToken: signAccessToken(updated) });
  } catch (error) {
    return next(error);
  }
};

export const logoutAll = async (req, res, next) => {
  try {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { tokenVersion: { increment: 1 } },
    });
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};