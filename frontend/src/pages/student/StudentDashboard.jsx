import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listClasses } from '../../api/classes.js';
import { getLearningMap, getReviewDue } from '../../api/learning.js';
import { errorMessage } from '../../api/client.js';
import Icon from '../../components/common/Icon.jsx';
import Tile, { TileGroup } from '../../components/common/Tile.jsx';
import { useAuthStore } from '../../store/authStore.js';

function StatCard({ tone, icon, label, value, unit }) {
  return (
    <div className={`stat-card ${tone}`}>
      <div className="stat-top">
        <span className="stat-icon"><Icon name={icon} /></span>
        <span>{label}</span>
      </div>
      <div className="stat-value">
        {value}{unit && <small>{unit}</small>}
      </div>
      <span className="stat-line" />
    </div>
  );
}

function Empty({ children }) {
  return <p className="dash-empty">{children}</p>;
}

function ProgressBar({ percent }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ background: '#e3ebe6', borderRadius: 8, height: 10, overflow: 'hidden', margin: '6px 0' }}
    >
      <div style={{ width: `${percent}%`, height: '100%', background: '#2f9e6e', transition: 'width .3s' }} />
    </div>
  );
}

function ProgressTree({ chapters }) {
  if (!chapters?.length) return <Empty>Chưa có chương/bài nào trong môn này.</Empty>;
  return (
    <div className="progress-tree">
      {chapters.map((ch) => (
        <div key={ch.id} className="chapter-block" style={{ marginBottom: 16 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong>{ch.name}</strong>
            <span className="pill">{ch.completed}/{ch.total} · {ch.percent}%</span>
          </div>
          <ProgressBar percent={ch.percent} />
          <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>
            {ch.lessons.map((l) => (
              <li key={l.id} className="row" style={{ marginTop: 6, gap: 8 }}>
                <span style={{ flex: 1 }}>
                  {l.status === 'completed' ? '✅' : l.status === 'in_progress' ? '📝' : '⬜'}{' '}
                  {l.name}
                  {l.bestScore > 0 && <small> · cao nhất {l.bestScore}%</small>}
                  {l.reviewDue && <em style={{ color: '#e8890c' }}> · đến hạn ôn</em>}
                </span>
                <Link className="btn btn-light" to={`/student/practice?topicId=${l.id}`}>
                  Luyện
                </Link>
              </li>
            ))}
          </ul>
        </div>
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
        if (list.length > 0) setClassId(list[0].id);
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
  const className = classes?.find((c) => c.id === classId);

  return (
    <div className="dash">
      <div className="dash-main">
        <div className="dash-head">
          <div>
            <h2>Chào {user.fullName} 👋</h2>
            <p className="dash-muted">Học cá nhân · tiến độ theo Chương → Bài</p>
          </div>
          {classes?.length > 0 && (
            <label className="dash-class">
              <Icon name="class" />
              <select value={classId} onChange={(e) => setClassId(e.target.value)} aria-label="Chọn môn">
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.subject})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {classes && classes.length === 0 && !error && (
          <div className="dash-card">
            <Empty>Chưa có môn học nào. Hãy đợi hệ thống nạp kho chuẩn.</Empty>
          </div>
        )}
        {error && <p className="error">{error}</p>}

        {classId && (
          <>
            <h3 className="dash-title">Tiến độ{className ? ` · ${className.name}` : ''}</h3>
            <div className="stat-grid">
              <StatCard
                tone="mint"
                icon="target"
                label="Bài hoàn thành"
                value={summary ? `${summary.completed}/${summary.total}` : '…'}
              />
              <StatCard
                tone="sky"
                icon="award"
                label="Tiến độ chung"
                value={summary ? summary.percent : '…'}
                unit="%"
              />
              <StatCard
                tone="peach"
                icon="pencil"
                label="Bài đến hạn ôn"
                value={due.length}
              />
            </div>

            <div className="dash-card">
              <div className="dash-card-head">
                <h3>Lộ trình Chương → Bài</h3>
                <Link to="/student/learning" className="dash-link">Xem đầy đủ →</Link>
              </div>
              {!map ? <Empty>Đang tải...</Empty> : <ProgressTree chapters={map.chapters} />}
            </div>

            {due.length > 0 && (
              <div className="dash-card">
                <div className="dash-card-head">
                  <h3>Cần ôn lại</h3>
                  <Link to="/student/review" className="dash-link">Gợi ý ôn tập →</Link>
                </div>
                <ul>
                  {due.slice(0, 5).map((t) => (
                    <li key={t.topicId}>
                      <strong>{t.name}</strong>
                      <small>
                        {' '}· sai {t.wrongCount} · đến hạn{' '}
                        {new Date(t.dueSince).toLocaleDateString('vi-VN')}
                      </small>{' '}
                      <Link to={`/student/practice?topicId=${t.topicId}`}>Luyện ngay</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        <TileGroup title="Học">
          <Tile to="/student/materials" icon="book" title="Tài liệu">
            Kho chuẩn + tài liệu cá nhân của em
          </Tile>
          <Tile to="/student/ask" icon="chat" title="Hỏi đáp">
            Hỏi theo tài liệu · trích nguồn · gợi ý bài khi từ chối
          </Tile>
          <Tile to="/student/practice" icon="pencil" title="Luyện tập">
            Quiz theo bài · ghi TopicMastery & LessonProgress
          </Tile>
          <Tile to="/student/learning" icon="topics" title="Lộ trình học">
            Thanh tiến độ Chương → Bài
          </Tile>
          <Tile to="/student/socratic" icon="steps" title="Giải bài từng bước">
            Gia sư gợi ý dần
          </Tile>
          <Tile to="/student/review" icon="target" title="Ôn tập">
            Bài đến hạn theo lịch cách quãng
          </Tile>
        </TileGroup>
      </div>
    </div>
  );
}