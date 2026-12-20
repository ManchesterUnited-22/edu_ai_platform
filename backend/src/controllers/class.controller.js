import prisma from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { parsePagination } from '../utils/pagination.js';

const classSelect = { id: true, name: true, subject: true, gradeLevel: true, createdAt: true };

export const listClasses = async (req, res, next) => {
  try {
    const { skip, take } = parsePagination(req.query);
    const classes = await prisma.class.findMany({
      select: classSelect,
      orderBy: [{ gradeLevel: 'asc' }, { subject: 'asc' }],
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
    const found = await prisma.class.findUnique({
      where: { id: req.params.classId },
      select: classSelect,
    });
    if (!found) throw new AppError('Không tìm thấy môn học', 404, 'CLASS_NOT_FOUND');
    return res.json({ class: found });
  } catch (error) {
    return next(error);
  }
};