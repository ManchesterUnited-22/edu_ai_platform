import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listClasses } from '../../api/classes.js';
import { getLearningMap, getReviewDue } from '../../api/learning.js';
import { errorMessage } from '../../api/client.js';
import Icon from '../../components/common/Icon.jsx';
import { useAuthStore } from '../../store/authStore.js';
import { readSelectedClass, saveSelectedClass } from '../../utils/selectedClass.js';
import '../../styles/home.css';
const ACTIONS = [
  ['/student/ask', 'chat', 'Hỏi đáp', 'Hỏi theo tài liệu, có trích nguồn', 'blue'],
  ['/student/socratic', 'steps', 'Giải từng bước', 'Gia sư gợi ý để em tự tìm ra đáp án', 'sage'],
  ['/student/practice', 'pencil', 'Luyện tập', 'Quiz theo bài, ghi nhận tiến độ', 'ochre'],
  ['/student/materials', 'book', 'Tài liệu', 'Kho chuẩn và tài liệu của em', 'blue'],
  ['/student/learning', 'topics', 'Lộ trình học', 'Chương → Bài, xem em đang ở đâu', 'sage'],
  ['/student/review', 'target', 'Ôn tập', 'Bài đến hạn ôn theo lịch cách quãng', 'ochre'],
];

const STATUS = {
  completed: ['st-done', 'Hoàn thành'],
  in_progress: ['st-doing', 'Đang học'],
  not_started: ['st-todo', 'Chưa học'],
};

const greeting = () => {
  const h = new Date().getHours();
  if (h < 11) return 'Chào buổi sáng';
  if (h < 14) return 'Chào buổi trưa';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
};

// Tên người Việt: tên gọi là từ cuối cùng
const givenName = (full = '') => full.trim().split(/\s+/).slice(-1)[0] || 'bạn';

function Ring({ percent = 0 }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="home-ring" role="img" aria-label={`Tiến độ chung ${percent}%`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="ring-bg" cx="60" cy="60" r={r} />
        <circle
          className="ring-fg"
          cx="60"
          cy="60"
          r={r}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(100, Math.max(0, percent)) / 100)}
        />
      </svg>
      <div>
        <strong>{percent}%</strong>
        <span>hoàn thành</span>
      </div>
    </div>
  );
}

function Stat({ tone, icon, label, value }) {
  return (
    <div className={`home-stat tone-${tone}`}>
      <span className="ico"><Icon name={icon} /></span>
      <div>
        <strong>{value}</strong>
        <span className="lbl">{label}</span>
      </div>
    </div>
  );
}

function Chapters({ chapters }) {
  if (!chapters?.length) {
    return <p className="home-empty">Môn này chưa có chương hay bài nào.</p>;
  }
  return (
    <div>
      {chapters.map((ch, i) => (
        <details className="home-chapter" key={ch.id} open={i === 0}>
          <summary>
            <span className="home-chapter-name">{ch.name}</span>
            <span className="home-chapter-meta">
              {ch.completed}/{ch.total} bài · {ch.percent}%
            </span>
            <span
              className="home-bar"
              role="progressbar"
              aria-valuenow={ch.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${ch.percent}%` }} />
            </span>
          </summary>
          <ul>
            {ch.lessons.map((l) => {
              const [cls, label] = STATUS[l.status] ?? STATUS.not_started;
              return (
                <li key={l.id} className="home-lesson">
                  <span className={`home-dot ${cls}`} aria-hidden="true" />
                  <span className="home-lesson-name">
                    {l.name}
                    <small>
                      {label}
                      {l.bestScore > 0 && ` · cao nhất ${l.bestScore}%`}
                    </small>
                  </span>
                  {l.reviewDue && <span className="home-chip warn">Đến hạn ôn</span>}
                  <Link className="btn btn-light home-mini" to={`/student/practice?topicId=${l.id}`}>
                    Luyện
                  </Link>
                </li>
              );
            })}
          </ul>
        </details>
      ))}
    </div>
  );
}

export default function StudentDashboard() {
  const user = useAuthStore((s) => s.user);
  const [classes, setClasses] = useState(null);
  const [classId, setClassId] = useState('');
  const [map, setMap] = useState(null);
  const [due, setDue] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listClasses()
      .then((list) => {
        setClasses(list);
        if (list.length > 0) {
  setClassId((list.find((c) => c.id === readSelectedClass()) ?? list[0]).id);
}
      })
      .catch((err) => {
        setClasses([]);
        setError(errorMessage(err));
      });
  }, []);

  useEffect(() => {
    if (!classId) return;
    setMap(null);
    setDue([]);
    setError('');
    Promise.allSettled([getLearningMap(classId), getReviewDue(classId)]).then(([m, d]) => {
      if (m.status === 'fulfilled') setMap(m.value);
      if (d.status === 'fulfilled') setDue(d.value ?? []);
      const failed = [m, d].find((r) => r.status === 'rejected');
      if (failed) setError(errorMessage(failed.reason));
    });
  }, [classId]);

  const summary = map?.summary;
  const current = classes?.find((c) => c.id === classId);

  return (
    <div className="home">
      <section className="home-hero">
        <div>
          <span className="home-kicker">{greeting().toUpperCase()}</span>
          <h2>Chào {givenName(user?.fullName)}, hôm nay mình học gì nhé?</h2>
          <p>Hỏi đáp có nguồn, luyện tập theo bài và theo dõi tiến độ của riêng em.</p>
          <div className="home-hero-actions">
            <Link className="btn home-btn-white" to="/student/ask">
              <Icon name="chat" /> Hỏi gia sư AI
            </Link>
            <Link className="btn home-btn-ghost" to="/student/practice">
              <Icon name="pencil" /> Luyện tập ngay
            </Link>
          </div>
        </div>
        {summary && <Ring percent={summary.percent} />}
      </section>

      {classes && classes.length === 0 && !error && (
        <p className="home-empty">Chưa có môn học nào. Hãy đợi hệ thống nạp kho chuẩn.</p>
      )}
      {error && <p className="error">{error}</p>}

      {classId && (
        <>
          <div className="home-toolbar">
            <h3>Tiến độ{current ? ` · ${current.name}` : ''}</h3>
            {classes?.length > 1 && (
              <label className="home-select">
                <Icon name="class" />
                <select
                  value={classId}
                  onChange={(e) => {
  saveSelectedClass(e.target.value);
  setClassId(e.target.value);
}}
                  aria-label="Chọn môn"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.subject})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="home-stats">
            <Stat
              tone="mint"
              icon="target"
              label="Bài đã hoàn thành"
              value={summary ? `${summary.completed}/${summary.total}` : '…'}
            />
            <Stat
              tone="sky"
              icon="award"
              label="Tiến độ chung"
              value={summary ? `${summary.percent}%` : '…'}
            />
            <Stat tone="peach" icon="clock" label="Bài đến hạn ôn" value={due.length} />
          </div>

          <section className="home-panel">
            <div className="home-panel-head">
              <h3>Lộ trình Chương → Bài</h3>
              <Link to="/student/learning" className="dash-link">Xem đầy đủ →</Link>
            </div>
            {!map ? <p className="home-empty">Đang tải...</p> : <Chapters chapters={map.chapters} />}
          </section>

          {due.length > 0 && (
            <section className="home-panel">
              <div className="home-panel-head">
                <h3>Cần ôn lại</h3>
                <Link to="/student/review" className="dash-link">Gợi ý ôn tập →</Link>
              </div>
              <ul className="home-due">
                {due.slice(0, 5).map((t) => (
                  <li key={t.topicId}>
                    <span>
                      <strong>{t.name}</strong>
                      <small>
                        Sai {t.wrongCount} lần · đến hạn{' '}
                        {new Date(t.dueSince).toLocaleDateString('vi-VN')}
                      </small>
                    </span>
                    <Link className="btn btn-light home-mini" to={`/student/practice?topicId=${t.topicId}`}>
                      Luyện ngay
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section>
        <div className="home-toolbar">
          <h3>Bắt đầu nhanh</h3>
        </div>
        <div className="home-actions">
          {ACTIONS.map(([to, icon, title, desc, tone]) => (
            <Link key={to} to={to} className="home-action">
              <span className={`icon-badge ${tone}`}><Icon name={icon} /></span>
              <span>
                <strong>{title}</strong>
                <span className="desc">{desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}