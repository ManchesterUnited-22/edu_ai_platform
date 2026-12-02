import { create } from 'zustand';

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
};

// Đọc hạn (exp) trong JWT, không cần gọi server
const tokenExpired = (token) => {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(base64));
    return typeof exp === 'number' && exp * 1000 <= Date.now();
  } catch {
    return false;
  }
};

const clearStorage = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('user');
};

const initialToken = localStorage.getItem('accessToken');
const startExpired = Boolean(initialToken) && tokenExpired(initialToken);
if (startExpired) clearStorage();

export const useAuthStore = create((set, get) => ({
  user: startExpired ? null : readUser(),
  token: startExpired ? null : initialToken,
  sessionExpired: startExpired,
  setSession: ({ user, accessToken }) => {
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('user', JSON.stringify(user));
    set({ user, token: accessToken, sessionExpired: false });
  },
  setAccessToken: (accessToken) => {
    localStorage.setItem('accessToken', accessToken);
    set({ token: accessToken, sessionExpired: false });
  },
  logout: () => {
    clearStorage();
    set({ user: null, token: null, sessionExpired: false });
  },
  // Gọi khi server trả 401: không reload trang, để ProtectedRoute tự điều hướng
  expireSession: () => {
    if (!get().token) return;
    clearStorage();
    set({ user: null, token: null, sessionExpired: true });
  },
}));