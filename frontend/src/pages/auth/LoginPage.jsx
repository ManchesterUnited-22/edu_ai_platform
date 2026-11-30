import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { login, verifyEmailLogin } from '../../api/auth.js';
import { errorMessage } from '../../api/client.js';
import { useAuthStore } from '../../store/authStore.js';

export const homeFor = (role) =>
  ({ admin: '/admin', parent: '/parent', student: '/student', teacher: '/teacher' })[role] ?? '/login';

export default function LoginPage() {
  const { user, setSession, sessionExpired } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Quay lại trang cũ nếu cùng vai trò, nếu không thì về trang chủ của vai trò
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
      if (challengeToken) {
        const data = await verifyEmailLogin(challengeToken, code, rememberDevice);
        if (data.trustedDeviceToken) localStorage.setItem('trustedDeviceToken', data.trustedDeviceToken);
        setSession(data);
        navigate(destination(data.user.role), { replace: true });
        return;
      }

      const data = await login(email, password, localStorage.getItem('trustedDeviceToken') ?? undefined);
      if (data.emailApprovalRequired) {
        setChallengeToken(data.challengeToken);
      } else {
        setSession(data);
        navigate(destination(data.user.role), { replace: true });
      }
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
          <li>Đăng nhập thiết bị lạ cần chủ tài khoản xác nhận qua email.</li>
          <li>Hiển thị thời gian, IP và trình duyệt của yêu cầu đăng nhập.</li>
          <li>Thiết bị tin cậy có thể được ghi nhớ trong thời hạn giới hạn.</li>
        </ul>
      </section>
      <form className="login-form" onSubmit={submit}>
        <div className="login-form-head">
          <span className="form-kicker">CHÀO MỪNG TRỞ LẠI</span>
          <h2>{challengeToken ? 'Xác nhận đăng nhập' : 'Đăng nhập'}</h2>
        </div>
        {challengeToken ? (
          <>
            <p className="auth-sub">Hãy mở email chính chủ, bấm “Cho phép”, rồi nhập mã OTP 6 số.</p>
            <label className="field">
              Mã OTP email
              <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} required autoFocus />
            </label>
            <label className="field">
              <span><input type="checkbox" checked={rememberDevice} onChange={(event) => setRememberDevice(event.target.checked)} /> Tin cậy thiết bị này trong 30 ngày</span>
            </label>
            <button type="button" className="btn btn-light" onClick={() => { setChallengeToken(''); setCode(''); }}>Quay lại</button>
          </>
        ) : (
          <>
            <p className="auth-sub">Chào mừng bạn quay lại 👋</p>
            {sessionExpired && (
              <p className="auth-sub">Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại. Bài đang làm của bạn được giữ lại.</p>
            )}
            <label className="field">Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="username" /></label>
            <label className="field">Mật khẩu<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" /></label>
          </>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn login-submit" disabled={busy}>{busy ? 'Đang xử lý...' : challengeToken ? 'Hoàn tất đăng nhập' : 'Đăng nhập'}</button>
        {!challengeToken && <p className="muted" style={{ marginTop: 12, textAlign: 'center' }}>Chưa có tài khoản? <Link to="/register">Đăng ký</Link></p>}
      </form>
    </div>
  );
}