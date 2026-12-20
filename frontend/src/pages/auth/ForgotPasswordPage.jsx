import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { forgotPassword, resetPassword, verifyResetOtp } from '../../api/auth.js';
import { errorMessage } from '../../api/client.js';

const STEPS = { EMAIL: 1, OTP: 2, PASSWORD: 3, DONE: 4 };

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(STEPS.EMAIL);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendOtp = async (event) => {
    event?.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const data = await forgotPassword(email.trim().toLowerCase());
      setInfo(data.message || 'Nếu email tồn tại, mã OTP đã được gửi.');
      setCooldown(Number(data.resendAfterSeconds ?? 60));
      setStep(STEPS.OTP);
      setCode('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const checkOtp = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await verifyResetOtp(email.trim().toLowerCase(), code.trim());
      setResetToken(data.resetToken);
      setInfo(data.message || 'OTP hợp lệ.');
      setStep(STEPS.PASSWORD);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitNewPassword = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await resetPassword(resetToken, newPassword, confirmPassword);
      setInfo(data.message || 'Đặt lại mật khẩu thành công.');
      setStep(STEPS.DONE);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <section className="login-brand">
        <span className="login-kicker">BẢO MẬT TÀI KHOẢN</span>
        <h1>Đặt lại mật khẩu</h1>
        <p className="login-lead">Xác thực bằng mã OTP gửi tới email đăng ký của bạn.</p>
        <ul>
          <li>OTP 6 số, hiệu lực 10 phút.</li>
          <li>Gửi lại mã sau 60 giây.</li>
          <li>Sau khi đổi mật khẩu, mọi phiên cũ bị đăng xuất.</li>
        </ul>
      </section>

      <div className="login-form">
        <div className="login-form-head">
          <span className="form-kicker">QUÊN MẬT KHẨU</span>
          <h2>
            {step === STEPS.EMAIL && 'Nhập email'}
            {step === STEPS.OTP && 'Nhập mã OTP'}
            {step === STEPS.PASSWORD && 'Mật khẩu mới'}
            {step === STEPS.DONE && 'Hoàn tất'}
          </h2>
        </div>

        {error && <p className="error">{error}</p>}
        {info && step !== STEPS.DONE && <p className="auth-sub">{info}</p>}

        {step === STEPS.EMAIL && (
          <form onSubmit={sendOtp}>
            <label className="field">
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
                autoFocus
              />
            </label>
            <button className="btn login-submit" disabled={busy}>
              {busy ? 'Đang gửi...' : 'Gửi mã OTP'}
            </button>
          </form>
        )}

        {step === STEPS.OTP && (
          <form onSubmit={checkOtp}>
            <p className="auth-sub">
              Nhập mã 6 số đã gửi tới <strong>{email}</strong>
            </p>
            <label className="field">
              Mã OTP
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                minLength={6}
                maxLength={6}
                required
                autoFocus
              />
            </label>
            <div className="row" style={{ gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-light"
                disabled={busy || cooldown > 0}
                onClick={sendOtp}
              >
                {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã'}
              </button>
              <button
                type="button"
                className="btn btn-light"
                onClick={() => {
                  setStep(STEPS.EMAIL);
                  setCode('');
                  setError('');
                  setInfo('');
                  setCooldown(0);
                }}
              >
                Đổi email
              </button>
            </div>
            <button className="btn login-submit" disabled={busy || code.length !== 6}>
              {busy ? 'Đang kiểm tra...' : 'Xác nhận OTP'}
            </button>
          </form>
        )}

        {step === STEPS.PASSWORD && (
          <form onSubmit={submitNewPassword}>
            <label className="field">
              Mật khẩu mới (tối thiểu 8 ký tự)
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                autoFocus
              />
            </label>
            <label className="field">
              Nhập lại mật khẩu mới
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            <button className="btn login-submit" disabled={busy}>
              {busy ? 'Đang lưu...' : 'Đặt mật khẩu mới'}
            </button>
          </form>
        )}

        {step === STEPS.DONE && (
          <div>
            <p className="auth-sub">{info || 'Đặt lại mật khẩu thành công.'}</p>
            <button
              className="btn login-submit"
              type="button"
              onClick={() => navigate('/login', { replace: true })}
            >
              Về trang đăng nhập
            </button>
          </div>
        )}

        {step !== STEPS.DONE && (
          <p className="muted" style={{ marginTop: 12, textAlign: 'center' }}>
            <Link to="/login">Quay lại đăng nhập</Link>
          </p>
        )}
      </div>
    </div>
  );
}