import { Link } from 'react-router-dom';
import Icon from '../components/common/Icon.jsx';
import { useAuthStore } from '../store/authStore.js';

const FEATURES = [
  ['chat', 'Hỏi đáp có trích dẫn', 'Trả lời từ tài liệu, kèm nguồn. Không có trong tài liệu thì nói thẳng.'],
  ['steps', 'Gia sư từng bước', 'Gợi ý từng bước để em tự tìm ra đáp án.'],
  ['pencil', 'Luyện tập theo bài', 'Quiz theo từng bài học, ghi nhận tiến độ và lịch ôn.'],
  ['topics', 'Lộ trình Chương → Bài', 'Theo dõi hoàn thành theo cây kiến thức.'],
  ['chart', 'Tiến độ cá nhân', 'Điểm luyện tập, chủ đề yếu và bài đến hạn ôn.'],
  ['book', 'Tài liệu học tập', 'Kho chuẩn + tài liệu cá nhân của em.'],
];

const STEPS = [
  ['Chọn môn / bài', 'Xem lộ trình Chương → Bài và chọn nội dung cần học.'],
  ['Học cùng AI', 'Hỏi đáp, luyện tập và giải bài từng bước dựa trên tài liệu.'],
  ['Theo dõi tiến độ', 'Xem hoàn thành, chủ đề yếu và lịch ôn cách quãng.'],
];

const Brand = () => (
  <Link to="/" className="brand">
    <span className="brand-mark">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M9 9h6" />
      </svg>
    </span>
    <span className="brand-name">Học tập AI</span>
  </Link>
);

export default function LandingPage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-wrap lp-nav-in">
          <Brand />
          <nav className="lp-links" aria-label="Điều hướng trang chủ">
            <a href="#features">Tính năng</a>
            <a href="#how">Cách hoạt động</a>
          </nav>
          <div className="lp-cta">
            {user ? (
              <Link className="btn" to="/student">Vào học</Link>
            ) : (
              <>
                <Link className="btn btn-light" to="/login">Đăng nhập</Link>
                <Link className="btn" to="/register">Đăng ký</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-wrap lp-hero-in">
          <div>
            <span className="lp-kicker">NỀN TẢNG HỌC TẬP ỨNG DỤNG AI</span>
            <h1>Học cá nhân với <em>trợ lý AI</em></h1>
            <p className="lp-lead">
              Hỏi đáp có nguồn, luyện tập theo bài, theo dõi tiến độ Chương → Bài.
            </p>
            <div className="lp-actions">
              {user ? (
                <Link className="btn" to="/student">Vào học</Link>
              ) : (
                <>
                  <Link className="btn" to="/register">Tạo tài khoản</Link>
                  <Link className="btn btn-light" to="/login">Tôi đã có tài khoản</Link>
                </>
              )}
            </div>
            <p className="lp-note">Dành cho học sinh · học theo lộ trình cá nhân.</p>
          </div>

          <div className="lp-mock" aria-hidden="true">
            <span className="lp-mock-tag">Minh họa</span>
            <div className="lp-bubble q">Định nghĩa đạo hàm là gì?</div>
            <div className="lp-bubble a">
              Đạo hàm của hàm số tại một điểm là giới hạn tỉ số gia số…
              <span className="lp-cite"><Icon name="book" /> Bài 1, trang 3</span>
            </div>
            <div className="lp-bubble q">Công thức lượng giác nâng cao?</div>
            <div className="lp-bubble a refuse">Phần này chưa có trong tài liệu, hãy học bài liên quan trước.</div>
          </div>
        </div>
      </section>

      <section className="lp-sec" id="features">
        <div className="lp-wrap">
          <div className="lp-head">
            <span className="lp-kicker">TÍNH NĂNG</span>
            <h2>Học thông minh, theo dõi rõ ràng</h2>
          </div>
          <div className="lp-grid">
            {FEATURES.map(([icon, title, desc]) => (
              <article key={title} className="lp-feature">
                <span className="icon-badge blue"><Icon name={icon} /></span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec" id="how">
        <div className="lp-wrap">
          <div className="lp-head">
            <span className="lp-kicker">CÁCH HOẠT ĐỘNG</span>
            <h2>Ba bước đơn giản</h2>
          </div>
          <ol className="lp-steps">
            {STEPS.map(([title, desc], i) => (
              <li key={title}>
                <b>{i + 1}</b>
                <h3>{title}</h3>
                <p>{desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {!user && (
        <section className="lp-wrap">
          <div className="lp-band">
            <div>
              <h2>Sẵn sàng bắt đầu?</h2>
              <p>Tạo tài khoản học sinh chỉ mất một phút.</p>
            </div>
            <div className="lp-actions">
              <Link className="btn lp-band-btn" to="/register">Đăng ký ngay</Link>
              <Link className="btn lp-band-ghost" to="/login">Đăng nhập</Link>
            </div>
          </div>
        </section>
      )}

      <footer className="lp-foot">
        <div className="lp-wrap">
          <Brand />
          <small>Nền tảng hỗ trợ học tập ứng dụng AI · Đồ án cơ sở 4</small>
        </div>
      </footer>
    </div>
  );
}