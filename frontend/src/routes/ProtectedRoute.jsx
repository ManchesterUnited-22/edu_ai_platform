import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';

export default function ProtectedRoute({ role }) {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  // Nhớ trang đang đứng để đăng nhập xong quay lại đúng chỗ
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return <Outlet />;
}