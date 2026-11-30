import { z } from 'zod';

const password = z.string().min(8).max(72);
const email = z.string().trim().toLowerCase().email().max(254);

export const registerSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(2).max(100),
  role: z.enum(['student', 'parent', 'teacher']).default('student'),
  teacherType: z.enum(['institution', 'independent', 'online']).optional(),
  teacherBio: z.string().trim().max(1000).optional(),
  teacherSubjects: z.string().trim().max(300).optional(),
  teacherExperienceYears: z.coerce.number().int().min(0).max(80).optional(),
  institutionEmail: email.optional(),
  inviteCode: z.string().trim().max(100).optional(),
}).refine((value) => value.role !== 'teacher' || Boolean(value.teacherType), {
  message: 'Vui lòng chọn loại hình giảng dạy',
  path: ['teacherType'],
});

export const loginSchema = z.object({
  email,
 password: z.string().min(1).max(128),
  trustedDeviceToken: z.string().min(20).max(128).optional(),
});

export const mfaTokenSchema = z.object({
  mfaToken: z.string().min(20).max(2048),
});

export const mfaCodeSchema = mfaTokenSchema.extend({
  code: z.string().trim().min(6).max(20),
});

export const verificationSchema = z.object({
  track: z.enum(['active_teacher', 'retired_teacher', 'teaching_student', 'new_graduate', 'language_teacher']),
});

export const emailLoginChallengeSchema = z.object({
  challengeToken: z.string().min(40).max(128),
  code: z.string().trim().regex(/^\d{6}$/, 'Mã OTP gồm 6 chữ số'),
  rememberDevice: z.boolean().default(true),
});

export const loginApprovalSchema = z.object({
  token: z.string().min(40).max(128),
  action: z.enum(['approve', 'reject']),
});