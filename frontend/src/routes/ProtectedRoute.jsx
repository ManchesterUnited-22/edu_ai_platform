import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';

// Hệ thống chỉ có một vai trò (học sinh): chỉ cần đã đăng nhập là vào được.
export default function ProtectedRoute() {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();

  // Nhớ trang đang đứng để đăng nhập xong quay lại đúng chỗ
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}