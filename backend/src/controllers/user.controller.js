// Thông tin cá nhân: đổi mật khẩu
import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { hashPassword, verifyPassword } from '../utils/hash.js';
import { signAccessToken } from '../utils/jwt.js';

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // req.user không chứa passwordHash nên phải đọc lại
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, role: true, passwordHash: true },
    });
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
      // Dùng 400 (không phải 401) để client không tưởng phiên đăng nhập hết hạn rồi tự đăng xuất
      throw new AppError('Mật khẩu hiện tại không đúng', 400, 'INVALID_CURRENT_PASSWORD');
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      // Thu hồi mọi thiết bị đã tin cậy và phiên OTP đang chờ: giáo viên/admin phải xác minh lại
      prisma.trustedDevice.deleteMany({ where: { userId: user.id } }),
      prisma.loginChallenge.updateMany({
        where: { userId: user.id, status: 'pending' },
        data: { status: 'expired' },
      }),
    ]);

    return res.json({ ok: true, accessToken: signAccessToken(user) });
  } catch (error) {
    return next(error);
  }
};