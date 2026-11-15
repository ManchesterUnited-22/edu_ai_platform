import { AppError } from '../utils/AppError.js';

export const requireVerifiedTeacher = (req, res, next) => {
  if (req.user?.role !== 'teacher') {
    return next(new AppError('Chỉ giáo viên mới có thể thực hiện thao tác này', 403, 'FORBIDDEN'));
  }
  if (req.user.verificationLevel !== 'verified' && req.user.verificationLevel !== 'trusted') {
    return next(new AppError(
      'Hãy hoàn tất xác minh hồ sơ giáo viên trước khi phát hành nội dung',
      403,
      'TEACHER_VERIFICATION_REQUIRED',
    ));
  }
  return next();
};
