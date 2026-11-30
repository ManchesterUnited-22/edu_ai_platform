import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { publicUser } from './auth.controller.js';

export const listTeachers = async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { role: 'teacher' },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ teachers: users.map(publicUser) });
  } catch (error) {
    return next(error);
  }
};

export const reviewTeacher = async (req, res, next) => {
  try {
    const { action } = req.body;
    if (!['approve', 'reject'].includes(action)) {
      throw new AppError('Hành động duyệt không hợp lệ', 400, 'INVALID_REVIEW_ACTION');
    }

    // Duyệt được cả tài khoản đang chờ lẫn đã bị từ chối; chỉ từ chối tài khoản đang chờ
    const allowedStatuses = action === 'approve' ? ['active', 'pending', 'rejected'] : ['active', 'pending'];
    const user = await prisma.user.findFirst({
      where: {
        id: req.params.userId,
        role: 'teacher',
        verificationLevel: 'basic',
        status: { in: allowedStatuses },
      },
    });
    if (!user) throw new AppError('Không tìm thấy giáo viên cần xử lý', 404, 'TEACHER_APPROVAL_NOT_FOUND');

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: action === 'approve'
        ? { verificationLevel: 'verified', status: 'active' }
        : { status: 'rejected' },
    });
    return res.json({
      user: publicUser(updated),
      message: action === 'approve' ? 'Đã duyệt giáo viên' : 'Đã từ chối giáo viên',
    });
  } catch (error) {
    return next(error);
  }
};

export const listSecurityEvents = async (req, res, next) => {
  try {
    const events = await prisma.securityEvent.findMany({
      where: { type: { not: 'teacher_ai_review' } },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        targetUser: { select: { fullName: true, email: true } },
        actorUser: { select: { fullName: true, email: true } },
      },
    });
    return res.json({ events });
  } catch (error) {
    return next(error);
  }
};