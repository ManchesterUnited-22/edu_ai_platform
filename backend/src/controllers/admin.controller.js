import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { publicUser } from './auth.controller.js';
import { sendTeacherReviewEmail } from '../services/email.js';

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

    const user = await prisma.user.findFirst({
      where: { id: req.params.userId, role: 'teacher' },
    });
    const isPending = user?.status === 'pending'
      || (user?.status === 'active' && user.verificationLevel === 'basic');
    // Duyệt được tài khoản đang chờ hoặc đã bị từ chối; chỉ từ chối tài khoản đang chờ
    if (!isPending && !(action === 'approve' && user?.status === 'rejected')) {
      throw new AppError('Không tìm thấy giáo viên cần xử lý', 404, 'TEACHER_APPROVAL_NOT_FOUND');
    }

    const approved = action === 'approve';
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: approved ? { verificationLevel: 'verified', status: 'active' } : { status: 'rejected' },
    });
    sendTeacherReviewEmail({ email: user.email, fullName: user.fullName, approved })
      .catch((error) => console.error('Không gửi được email kết quả duyệt:', error));

    return res.json({
      user: publicUser(updated),
      message: approved ? 'Đã duyệt giáo viên' : 'Đã từ chối giáo viên',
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