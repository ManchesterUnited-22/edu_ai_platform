import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { login } from '../../api/auth.js';
import { errorMessage } from '../../api/client.js';
import { useAuthStore } from '../../store/authStore.js';

export const homeFor = () => '/student';

export default function LoginPage() {
  const { user, setSession, sessionExpired } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const destination = () =>
    from?.pathname?.startsWith('/student')
      ? `${from.pathname}${from.search ?? ''}`
      : '/student';

  if (user) return <Navigate to={destination()} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await login(email, password);
      setSession(data);
      navigate(destination(), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <section className="login-brand">
        <span className="login-kicker">HỌC TẬP CÁ NHÂN</span>
        <h1>Học từ chính tài liệu của mình</h1>
        <p className="login-lead">
          Hỏi đáp có trích nguồn, luyện tập theo bài, theo dõi tiến độ Chương → Bài.
        </p>
        <ul>
          <li>Hỏi đáp RAG kèm trích dẫn tài liệu.</li>
          <li>Quiz luyện tập theo từng bài học.</li>
          <li>Lộ trình và lịch ôn cách quãng.</li>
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
            Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.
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