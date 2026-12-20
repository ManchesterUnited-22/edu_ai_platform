import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { login } from '../../api/auth.js';
import { errorMessage } from '../../api/client.js';
import { useAuthStore } from '../../store/authStore.js';

export const homeFor = (role) =>
  ({ admin: '/admin', parent: '/parent', student: '/student', teacher: '/teacher' })[role] ??
  '/login';

export default function LoginPage() {
  const { user, setSession, sessionExpired } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const destination = (role) =>
    from?.pathname?.startsWith(homeFor(role))
      ? `${from.pathname}${from.search ?? ''}`
      : homeFor(role);

  if (user) return <Navigate to={destination(user.role)} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await login(email, password);
      setSession(data);
      navigate(destination(data.user.role), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <section className="login-brand">
        <span className="login-kicker">HỌC TẬP CÓ ĐỊNH HƯỚNG</span>
        <h1>Học từ chính tài liệu của lớp mình</h1>
        <p className="login-lead">Không gian học tập thông minh, an toàn và có kiểm soát.</p>
        <ul>
          <li>Hỏi đáp có trích dẫn từ tài liệu lớp.</li>
          <li>Theo dõi tiến độ và ôn tập theo lỗ hổng kiến thức.</li>
          <li>Bảo mật tài khoản bằng mật khẩu mạnh.</li>
        </ul>
      </section>

      <form className="login-form" onSubmit={submit}>
        <div className="login-form-head">
          <span className="form-kicker">CHÀO MỪNG TRỞ LẠI</span>
          <h2>Đăng nhập</h2>
        </div>
        <p className="auth-sub">Chào mừng bạn quay lại 👋</p>
        {sessionExpired && (
          <p className="auth-sub">
            Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại. Bài đang làm của bạn được giữ lại.
          </p>
        )}
        <label className="field">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="username"
          />
        </label>
        <label className="field">
          Mật khẩu
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        <p className="muted" style={{ marginTop: 4, textAlign: 'right' }}>
          <Link to="/forgot-password">Quên mật khẩu?</Link>
        </p>
        {error && <p className="error">{error}</p>}
        <button className="btn login-submit" disabled={busy}>
          {busy ? 'Đang xử lý...' : 'Đăng nhập'}
        </button>
        <p className="muted" style={{ marginTop: 12, textAlign: 'center' }}>
          Chưa có tài khoản? <Link to="/register">Đăng ký</Link>
        </p>
      </form>
    </div>
  );
}