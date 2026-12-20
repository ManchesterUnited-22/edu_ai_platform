import client from './client.js';
import { useAuthStore } from '../store/authStore.js';

export const login = (email, password) =>
  client.post('/auth/login', { email, password }).then((response) => response.data);

export const register = (body) =>
  client.post('/auth/register', body).then((response) => response.data);

export const changePassword = (currentPassword, newPassword) =>
  client.post('/auth/change-password', { currentPassword, newPassword }).then(({ data }) => {
    useAuthStore.getState().setAccessToken(data.accessToken);
    return data;
  });

export const logoutAll = () =>
  client.post('/auth/logout-all').then(() => useAuthStore.getState().logout());

export const forgotPassword = (email) =>
  client.post('/auth/forgot-password', { email }).then((r) => r.data);

export const verifyResetOtp = (email, code) =>
  client.post('/auth/verify-reset-otp', { email, code }).then((r) => r.data);

export const resetPassword = (resetToken, newPassword, confirmPassword) =>
  client
    .post('/auth/reset-password', { resetToken, newPassword, confirmPassword })
    .then((r) => r.data);