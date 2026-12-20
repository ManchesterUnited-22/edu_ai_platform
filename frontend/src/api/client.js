import axios from 'axios';
import { useAuthStore } from '../store/authStore.js';

const client = axios.create({ baseURL: `${import.meta.env.VITE_API_URL ?? ''}/api/v1` });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = error.config?.url ?? '';
    if (error.response?.status === 401 && !url.includes('/auth/login')) {
      // Không dùng window.location.assign nữa (reload cứng làm mất state)
      useAuthStore.getState().expireSession();
    }
    return Promise.reject(error);
  },
);

/** Lấy thông báo lỗi tiếng Việt từ backend: { error: { code, message } } */
export const errorMessage = (error) =>
  error.response?.data?.error?.message ?? 'Không kết nối được máy chủ';

export default client;