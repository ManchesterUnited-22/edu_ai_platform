import client from './client.js';
import { useAuthStore } from '../store/authStore.js';

export const login = (email, password, trustedDeviceToken) =>
  client.post('/auth/login', { email, password, trustedDeviceToken }).then((response) => response.data);

export const register = (body) => client.post('/auth/register', body).then((response) => response.data);

export const verifyEmailLogin = (challengeToken, code, rememberDevice = true) =>
  client.post('/auth/login/verify-email', { challengeToken, code, rememberDevice }).then((response) => response.data);

export const changePassword = (currentPassword, newPassword) =>
  client.post('/auth/change-password', { currentPassword, newPassword }).then(({ data }) => {
    useAuthStore.getState().setAccessToken(data.accessToken);
    return data;
  });

export const logoutAll = () =>
  client.post('/auth/logout-all').then(() => useAuthStore.getState().logout());