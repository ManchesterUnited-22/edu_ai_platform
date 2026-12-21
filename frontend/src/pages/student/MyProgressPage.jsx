
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyProgress } from '../../api/progress.js';
import { getLearningMap, getReviewDue } from '../../api/learning.js';
import { errorMessage } from '../../api/client.js';
import ScoreChart from '../../components/charts/ScoreChart.jsx';
import TopicAccuracyList from '../../components/charts/TopicAccuracyList.jsx';
import ActivityGrid from '../../components/charts/ActivityGrid.jsx';
import ClassPicker from '../../components/common/ClassPicker.jsx';

const practiceLink = (topicId) => (topicId ? `/student/practice?topicId=${topicId}` : '/student/practice');

/** Bài đến hạn ôn đứng trước, rồi đến bài yếu; không lặp bài, tối đa 3 việc. */
function nextSteps(due, weakTopics) {
  const steps = [
    ...due.map((d) => ({ topicId: d.topicId, name: d.name, reason: 'Đến hạn ôn lại' })),
    ...weakTopics.map((t) => ({
      topicId: t.topicId,
      name: t.topic,
      reason: `Gần đây mới đúng ${Math.round(t.accuracy * 100)}%`,
    })),
  ];
  return steps.filter((s, i) => steps.findIndex((o) => o.name === s.name) === i).slice(0, 3);
}

function trendText(trend) {
  if (trend === null) return 'Làm đủ 10 quiz để xem xu hướng';
  if (trend === 0) return 'Giữ nguyên so với 5 quiz trước';
  return `${trend > 0 ? 'Tăng' : 'Giảm'} ${Math.abs(trend)} điểm so với 5 quiz trước`;
}

export default function MyProgressPage() {
  const [classId, setClassId] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!classId) return undefined;
    let stale = false;
    setData(null);
    setError('');
    Promise.all([getMyProgress(classId), getLearningMap(classId), getReviewDue(classId)])
      .then(([progress, map, due]) => !stale && setData({ progress, map, due }))
      .catch((e) => !stale && setError(errorMessage(e)));
    return () => { stale = true; };
  }, [classId]);

  const p = data?.progress;
  const steps = data ? nextSteps(data.due, p.weakTopics) : [];
  const answered = p?.topics.reduce((s, t) => s + t.total, 0) ?? 0;
  const correct = p?.topics.reduce((s, t) => s + t.correct, 0) ?? 0;

  return (
    <>
      <h2>Tiến độ của em</h2>
      <ClassPicker value={classId} onChange={setClassId} />
      {error && <p className="error">{error}</p>}
      {classId && !data && !error && <p>Đang tải...</p>}

      {data && p.practice.count === 0 && (
        <div className="empty-state">
          <p>Em chưa nộp quiz nào ở môn này. Làm một quiz để bắt đầu theo dõi tiến độ.</p>
          <Link className="btn" to="/student/practice">Làm quiz đầu tiên</Link>
        </div>
      )}

      {data && p.practice.count > 0 && (
        <>
          <div className="stat-grid">
            {data.map.summary.total > 0 && (
              <div className="card">
                <span className="muted">Bài đã hoàn thành</span>
                <strong>{data.map.summary.completed}/{data.map.summary.total}</strong>
                <div
                  className="home-bar"
                  role="progressbar"
                  aria-label="Bài đã hoàn thành"
                  aria-valuenow={data.map.summary.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span style={{ width: `${data.map.summary.percent}%` }} />
                </div>
                <Link to="/student/learning">Xem lộ trình học</Link>
              </div>
            )}

            <div className="card">
              <span className="muted">Câu trả lời đúng</span>
              <strong>{correct}/{answered}</strong>
              <small>{answered ? Math.round((correct / answered) * 100) : 0}% trên tổng số câu đã làm</small>
            </div>

            <div className="card">
              <span className="muted">Điểm trung bình ({p.practice.count} quiz)</span>
              <strong>{p.practice.average}/10</strong>
              <small>{trendText(p.practice.trend)}</small>
            </div>

            <div className="card">
              <span className="muted">Chuỗi ngày học</span>
              <strong>{p.activity.streak} ngày</strong>
              <small>
                {p.activity.days.at(-1).count > 0
                  ? 'Hôm nay em đã luyện tập'
                  : 'Làm một quiz hôm nay để giữ chuỗi'}
              </small>
            </div>
          </div>

          {steps.length > 0 && (
            <div className="card">
              <h3>Nên làm tiếp</h3>
              {steps.map((s) => (
                <div className="row step-row" key={s.name}>
                  <span><strong>{s.name}</strong><br /><small>{s.reason}</small></span>
                  <Link className="btn btn-light" to={practiceLink(s.topicId)}>Làm quiz ôn</Link>
                </div>
              ))}
              <Link to="/student/review">Xem gợi ý ôn tập</Link>
            </div>
          )}

          <div className="card">
            <h3>Điểm {p.practice.recent.length} quiz gần nhất</h3>
            <ScoreChart attempts={p.practice.recent} />
          </div>

          <div className="card">
            <h3>Số quiz trong 28 ngày qua</h3>
            <ActivityGrid days={p.activity.days} />
          </div>

          <div className="card">
            <h3>Tỉ lệ đúng theo bài / tài liệu</h3>
            <TopicAccuracyList topics={p.topics} />
          </div>
        </>
      )}
    </>
  );
}
