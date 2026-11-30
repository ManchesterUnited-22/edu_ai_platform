import { AppError } from '../utils/AppError.js';

const FIELD_LABELS = {
  email: 'Email',
  password: 'Mật khẩu (8–72 ký tự)',
  fullName: 'Họ và tên',
  role: 'Vai trò',
  teacherType: 'Loại hình giảng dạy',
  teacherBio: 'Giới thiệu',
  teacherSubjects: 'Môn giảng dạy',
  teacherExperienceYears: 'Số năm kinh nghiệm',
  institutionEmail: 'Email tổ chức',
  code: 'Mã OTP (6 chữ số)',
  challengeToken: 'Phiên xác thực',
  trustedDeviceToken: 'Thiết bị tin cậy',
    currentPassword: 'Mật khẩu hiện tại',
  newPassword: 'Mật khẩu mới (8–72 ký tự)',
};

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? '')))]
      .filter(Boolean)
      .map((name) => FIELD_LABELS[name] ?? name);
    return next(
      new AppError(
        fields.length ? `Dữ liệu không hợp lệ: ${fields.join(', ')}` : 'Dữ liệu không hợp lệ',
        400,
        'VALIDATION_ERROR',
      ),
    );
  }

  req.body = result.data;
  return next();
};