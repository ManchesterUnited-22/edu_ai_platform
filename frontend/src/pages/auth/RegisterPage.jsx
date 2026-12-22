import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { register } from '../../api/auth.js';
import { errorMessage } from '../../api/client.js';
import { useAuthStore } from '../../store/authStore.js';
import BackLink from '../../components/common/BackLink.jsx';

export default function RegisterPage() {
  const user = useAuthStore((s) => s.user);
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirm: '',
  });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/student" replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Mật khẩu cần ít nhất 8 ký tự');
    if (form.password !== form.confirm) return setError('Mật khẩu nhập lại chưa khớp');

    setBusy(true);
    try {
      const data = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      setSession(data);
      navigate('/student', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rg">
      <header className="rg-top">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M9 9h6" />
            </svg>
          </span>
          <span className="brand-name">Học tập AI</span>
        </Link>
        <span>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </span>
      </header>

      <form className="rg-card" onSubmit={submit} style={{ maxWidth: 420, margin: '40px auto' }}>
        <span className="form-kicker">TÀI KHOẢN HỌC SINH</span>
        <h1>Tạo tài khoản</h1>
        <p className="auth-sub">Đăng ký để học theo lộ trình cá nhân, hỏi đáp và luyện tập.</p>

        <label className="field">
          Họ và tên
          <input
            value={form.fullName}
            onChange={set('fullName')}
            minLength={2}
            maxLength={100}
            required
            autoComplete="name"
          />
        </label>
        <label className="field">
          Email
          <input
            type="email"
            value={form.email}
            onChange={set('email')}
            required
            autoComplete="username"
          />
        </label>
        <label className="field">
          Mật khẩu (ít nhất 8 ký tự)
          <div className="rg-pass">
            <input
              type={show ? 'text' : 'password'}
              value={form.password}
              onChange={set('password')}
              minLength={8}
              required
              autoComplete="new-password"
            />
            <button type="button" onClick={() => setShow((v) => !v)}>
              {show ? 'Ẩn' : 'Hiện'}
            </button>
          </div>
        </label>
        <label className="field">
          Nhập lại mật khẩu
          <input
            type={show ? 'text' : 'password'}
            value={form.confirm}
            onChange={set('confirm')}
            required
            autoComplete="new-password"
          />
        </label>

        {error && <p className="error">{error}</p>}
        <button className="btn login-submit" disabled={busy}>
          {busy ? 'Đang tạo tài khoản...' : 'Đăng ký'}
        </button>
        <p className="rg-back">
          <BackLink to="/">Về trang chủ</BackLink>
        </p>
      </form>
    </div>
  );
}