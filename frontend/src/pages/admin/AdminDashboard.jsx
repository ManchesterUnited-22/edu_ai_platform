import { useEffect, useState } from 'react';
import { listSecurityEvents, listTeachers, reviewTeacher } from '../../api/admin.js';
import Loading from '../../components/common/Loading.jsx';

const TEACHER_TYPES = {
  institution: 'Trường học / trung tâm',
  independent: 'Gia sư / giáo viên tự do',
  online: 'Giáo viên online',
};

const EVENT_LABELS = {
  failed_teacher_login: 'Đăng nhập sai vào tài khoản giáo viên',
  teacher_role_misuse: 'Tài khoản cố dùng chức năng giáo viên',
  pending_teacher_access: 'Giáo viên chưa được duyệt cố truy cập',
  
};

const FILTERS = [
  { key: 'pending', label: 'Chờ duyệt', empty: 'Không có giáo viên nào đang chờ duyệt.' },
  { key: 'approved', label: 'Đã duyệt', empty: 'Chưa có giáo viên nào được duyệt.' },
  { key: 'rejected', label: 'Đã từ chối', empty: 'Chưa từ chối giáo viên nào.' },
];

const ALERT_SCORE = 50;

const groupOf = (teacher) => {
  if (teacher.status === 'rejected' || teacher.status === 'suspended') return 'rejected';
  if (teacher.status === 'pending' || teacher.verificationLevel === 'basic') return 'pending';
  return 'approved';
};

const riskOf = (score) => {
  if (score >= 70) return { label: 'Rủi ro cao', className: 'high' };
  if (score >= ALERT_SCORE) return { label: 'Cần chú ý', className: 'medium' };
  return { label: 'Bình thường', className: 'low' };
};

const errorOf = (e, fallback) => e.response?.data?.error?.message ?? fallback;

function TeacherRow({ teacher, busy, onReview }) {
  const group = groupOf(teacher);
  const details = [
    ['Email trường', teacher.institutionEmail],
    ['Môn dạy', teacher.teacherSubjects],
    ['Kinh nghiệm', teacher.teacherExperienceYears != null ? `${teacher.teacherExperienceYears} năm` : null],
    ['Giới thiệu', teacher.teacherBio],
  ].filter(([, value]) => value);

  return (
    <article className="admin-teacher">
      <div className="admin-teacher-info">
        <strong>{teacher.fullName}</strong>
        <small>{teacher.email}</small>
        <small>
          {TEACHER_TYPES[teacher.teacherType] ?? 'Chưa chọn loại hình'}
          {' · Đăng ký '}
          {new Date(teacher.createdAt).toLocaleDateString('vi-VN')}
        </small>
        {details.length > 0 && (
          <details>
            <summary>Xem hồ sơ</summary>
            <dl>
              {details.map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
          </details>
        )}
      </div>
      {group !== 'approved' && (
        <div className="row">
          <button type="button" className="btn" disabled={busy} onClick={() => onReview(teacher, 'approve')}>
            {group === 'rejected' ? 'Duyệt lại' : 'Duyệt'}
          </button>
          {group === 'pending' && (
            <button type="button" className="btn btn-light" disabled={busy} onClick={() => onReview(teacher, 'reject')}>
              Từ chối
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export default function AdminDashboard() {
  const [teachers, setTeachers] = useState(null);
  const [events, setEvents] = useState([]);
  const [tab, setTab] = useState('teachers');
  const [filter, setFilter] = useState('pending');
  const [keyword, setKeyword] = useState('');
  const [alertsOnly, setAlertsOnly] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [nextTeachers, nextEvents] = await Promise.all([listTeachers(), listSecurityEvents()]);
      setTeachers(nextTeachers);
      setEvents(nextEvents);
      setError('');
    } catch (e) {
      setError(errorOf(e, 'Không tải được dữ liệu quản trị'));
    }
  };

  useEffect(() => { load(); }, []);

  const review = async (teacher, action) => {
    if (action === 'reject' && !window.confirm(`Từ chối ${teacher.fullName}? Tài khoản này sẽ không đăng nhập được.`)) return;
    setBusyId(teacher.id);
    setNotice('');
    try {
      const result = await reviewTeacher(teacher.id, action);
      await load();
      setNotice(`${result.message}: ${teacher.fullName}`);
    } catch (e) {
      setError(errorOf(e, 'Không thể cập nhật tài khoản'));
    } finally {
      setBusyId('');
    }
  };

  if (!teachers) {
    if (!error) return <Loading text="Đang tải khu vực quản trị..." />;
    return (
      <div className="card">
        <p className="error">{error}</p>
        <button type="button" className="btn" onClick={load}>Thử lại</button>
      </div>
    );
  }

  const counts = { pending: 0, approved: 0, rejected: 0 };
  teachers.forEach((teacher) => { counts[groupOf(teacher)] += 1; });
  const alerts = events.filter((event) => event.riskScore >= ALERT_SCORE);

  const search = keyword.trim().toLowerCase();
  const shownTeachers = teachers.filter((teacher) => groupOf(teacher) === filter
    && `${teacher.fullName} ${teacher.email}`.toLowerCase().includes(search));
  const shownEvents = alertsOnly ? alerts : events;

  return (
    <div className="admin-page">
      <div className="dash-head">
        <div>
          <h2>Quản trị hệ thống</h2>
          <p className="dash-muted">Duyệt tài khoản giáo viên và theo dõi hoạt động đăng nhập.</p>
        </div>
        <button type="button" className="btn btn-light" onClick={load}>Tải lại</button>
      </div>

      <div className="admin-stats">
        <div className="card stat-card peach"><span className="stat-top">Giáo viên chờ duyệt</span><div className="stat-value">{counts.pending}</div></div>
        <div className="card stat-card mint"><span className="stat-top">Giáo viên đã duyệt</span><div className="stat-value">{counts.approved}</div></div>
        <div className="card stat-card lavender"><span className="stat-top">Cảnh báo bảo mật</span><div className="stat-value">{alerts.length}</div></div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="admin-success" role="status">{notice}</p>}

      <div className="admin-tabs">
        <button type="button" className={tab === 'teachers' ? 'active' : ''} onClick={() => setTab('teachers')}>Giáo viên</button>
        <button type="button" className={tab === 'security' ? 'active' : ''} onClick={() => setTab('security')}>Nhật ký bảo mật</button>
      </div>

      {tab === 'teachers' ? (
        <section className="card">
          <div className="admin-toolbar">
            <div className="row">
              {FILTERS.map(({ key, label }) => (
                <button type="button" key={key} className={`admin-chip ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
                  {label} ({counts[key]})
                </button>
              ))}
            </div>
            <input type="search" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm theo tên hoặc email" aria-label="Tìm giáo viên" />
          </div>
          {shownTeachers.length === 0 ? (
            <p className="empty">{search ? 'Không tìm thấy giáo viên phù hợp.' : FILTERS.find((f) => f.key === filter).empty}</p>
          ) : (
            <div className="admin-list">
              {shownTeachers.map((teacher) => (
                <TeacherRow key={teacher.id} teacher={teacher} busy={busyId === teacher.id} onReview={review} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="card">
          <div className="admin-toolbar">
            <span className="dash-muted">100 sự kiện gần nhất</span>
            <label className="admin-check">
              <input type="checkbox" checked={alertsOnly} onChange={(e) => setAlertsOnly(e.target.checked)} />
              Chỉ hiện cảnh báo
            </label>
          </div>
          {shownEvents.length === 0 ? <p className="empty">Chưa có sự kiện nào.</p> : (
            <div className="admin-list">
              {shownEvents.map((event) => {
                const person = event.targetUser ?? event.actorUser;
                const risk = riskOf(event.riskScore);
                return (
                  <div className="admin-event-row" key={event.id}>
                    <div>
                      <strong>{EVENT_LABELS[event.type] ?? event.type}</strong>
                      <small>{person ? `${person.fullName} · ${person.email}` : 'Không xác định tài khoản'}</small>
                      <small>{new Date(event.createdAt).toLocaleString('vi-VN')} · IP {event.ipAddress ?? 'không xác định'}</small>
                      {Array.isArray(event.riskReasons) && event.riskReasons.length > 0 && <small>{event.riskReasons.join('. ')}</small>}
                    </div>
                    <span className={`admin-risk ${risk.className}`}>{risk.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}