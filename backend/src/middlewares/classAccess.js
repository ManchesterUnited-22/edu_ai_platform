import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';

/** Môn học thuộc kho chuẩn: mọi học sinh đã đăng nhập đều truy cập được. */
export const requireClassMember = async (req, res, next) => {
  try {
    const found = await prisma.class.findUnique({ where: { id: req.params.classId, ownerId: req.user.id } });
    if (!found) throw new AppError('Không tìm thấy môn học', 404, 'CLASS_NOT_FOUND');
    req.classRecord = found;
    return next();
  } catch (error) {
    return next(error);
  }
};