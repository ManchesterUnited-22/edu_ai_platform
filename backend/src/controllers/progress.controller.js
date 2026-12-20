// Xử lý tiến độ học tập
import { getMyHistory, getStudentProgress } from '../services/progress/progressService.js';

const handle = (fn) => async (req, res, next) => {
  try {
    return await fn(req, res);
  } catch (error) {
    return next(error);
  }
};

export const myProgress = handle(async (req, res) => {
  const progress = await getStudentProgress({ studentId: req.user.id, classId: req.classRecord.id });
  return res.json({ progress });
});

export const myHistory = handle(async (req, res) => {
  const data = await getMyHistory({ studentId: req.user.id, classId: req.classRecord.id });
  return res.json(data);
});