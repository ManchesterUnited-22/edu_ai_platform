import { z } from 'zod';

const password = z.string().min(8).max(72);
const email = z.string().trim().toLowerCase().email().max(254);

export const registerSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(2).max(100),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: password,
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại',
    path: ['newPassword'],
  });

export const forgotPasswordSchema = z.object({
  email,
});

export const verifyResetOtpSchema = z.object({
  email,
  code: z.string().trim().regex(/^\d{6}$/, 'Mã OTP phải gồm 6 chữ số'),
});

export const resetPasswordSchema = z
  .object({
    resetToken: z.string().min(20).max(128),
    newPassword: password,
    confirmPassword: z.string().min(1).max(128),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });