import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { parsePagination } from '../utils/pagination.js';

const classSelect = { id: true, name: true, subject: true, gradeLevel: true, createdAt: true };

export const listClasses = async (req, res, next) => {
  try {
    const { skip, take } = parsePagination(req.query);
    const classes = await prisma.class.findMany({
      where: { ownerId: req.user.id },
      select: classSelect,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    });
    return res.json({ classes });
  } catch (error) {
    return next(error);
  }
};

export const getClass = async (req, res, next) => {
  try {
    const found = await prisma.class.findFirst({
      where: { id: req.params.classId, ownerId: req.user.id },
      select: classSelect,
    });
    if (!found) throw new AppError('Không tìm thấy môn học', 404, 'CLASS_NOT_FOUND');
    return res.json({ class: found });
  } catch (error) {
    return next(error);
  }
};

export const createClass = async (req, res, next) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    if (!name || name.length > 80) throw new AppError('Tên môn dài từ 1 đến 80 ký tự', 400, 'INVALID_NAME');
    const created = await prisma.class.create({
      data: { name, subject: name, ownerId: req.user.id },
      select: classSelect,
    });
    return res.status(201).json({ class: created });
  } catch (error) {
    if (error.code === 'P2002') return next(new AppError('Bạn đã có môn này rồi', 409, 'CLASS_EXISTS'));
    return next(error);
  }
};