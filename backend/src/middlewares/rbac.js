import { AppError } from '../utils/AppError.js';
import prisma from '../config/db.js';
import { shouldRecord } from '../utils/securityThrottle.js';
import logger from '../utils/logger.js';

export const requireRole = (...allowedRoles) => async (req, res, next) => {
  if (!req.user) {
    return next(
      new AppError('Cần xác thực trước khi kiểm tra quyền', 401, 'AUTHENTICATION_REQUIRED'),
    );
  }

  if (!allowedRoles.includes(req.user.role)) {
    if (
      allowedRoles.includes('teacher') &&
      ['student', 'parent'].includes(req.user.role) &&
      shouldRecord(`teacher_role_misuse:${req.user.id}`)
    ) {
      await prisma.securityEvent.create({
        data: {
          type: 'teacher_role_misuse',
          actorUserId: req.user.id,
          ipAddress: req.ip,
          userAgent: req.get('user-agent')?.slice(0, 500),
          riskScore: 55,
          riskReasons: ['Tài khoản đã xác định cố truy cập chức năng giáo viên'],
          metadata: { requestedRoles: allowedRoles },
        },
      }).catch((error) =>
        logger.error({ err: error }, 'Không thể ghi nhận sự kiện lạm dụng quyền'));
    }
    return next(new AppError('Bạn không có quyền thực hiện thao tác này', 403, 'FORBIDDEN'));
  }

  return next();
};
