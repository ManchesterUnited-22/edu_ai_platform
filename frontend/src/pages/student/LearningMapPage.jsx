import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getLearningMap, getReviewDue } from '../../api/learning.js';
import { errorMessage } from '../../api/client.js';
import ClassPicker from '../../components/common/ClassPicker.jsx';
import BackLink from '../../components/common/BackLink.jsx';

const STATUS_LABEL = { not_started: 'Chưa học', in_progress: 'Đang học', completed: 'Hoàn thành' };
const STATUS_COLOR = { not_started: '#6b7a90', in_progress: '#2563b0', completed: '#2f9e6e' };

function ProgressBar({ percent }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ background: '#e3ebe6', borderRadius: 8, height: 10, overflow: 'hidden' }}
    >
      <div style={{ width: `${percent}%`, height: '100%', background: '#2f9e6e', transition: 'width .3s' }} />
    </div>
  );
}

export default function LearningMapPage() {
  const [classId, setClassId] = useState(null);
  const [data, setData] = useState(null);
  const [due, setDue] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!classId) return;
    setData(null);
    setError('');
    Promise.all([getLearningMap(classId), getReviewDue(classId)])
      .then(([map, dueList]) => {
        setData(map);
        setDue(dueList);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [classId]);

  return (
    <>
      <BackLink to="/student" />
      <h2>Lộ trình học</h2>
      <ClassPicker value={classId} onChange={setClassId} />
      {error && <p className="error">{error}</p>}
      {classId && !data && !error && <p>Đang tải...</p>}

      {data && (
        <>
          <div className="card">
            <h3>Tiến độ môn học: {data.summary.percent}%</h3>
            <ProgressBar percent={data.summary.percent} />
            <small>Đã hoàn thành {data.summary.completed}/{data.summary.total} bài</small>
          </div>

          {due.length > 0 && (
            <div className="card" style={{ borderLeft: '4px solid #e8890c' }}>
              <h3>Đến hạn ôn lại</h3>
              {due.map((d) => (
                <p key={d.topicId}>
                  <strong>{d.name}</strong>{' '}
                  <small>(đã sai {d.wrongCount} câu)</small>{' '}
                  <Link to={`/student/practice?topicId=${d.topicId}`}>Ôn ngay →</Link>
                </p>
              ))}
            </div>
          )}

          {data.chapters.length === 0 && <div className="card">Môn học này chưa có chương nào.</div>}

          {data.chapters.map((chapter) => (
            <div className="card" key={chapter.id}>
              <h3>{chapter.name}</h3>
              <ProgressBar percent={chapter.percent} />
              <small>{chapter.completed}/{chapter.total} bài · {chapter.percent}%</small>{' '}
              <Link to={`/student/practice?topicId=${chapter.id}`}>Quiz cả chương →</Link>

              {chapter.lessons.map((l) => (
                <div className="row" key={l.id} style={{ marginTop: 8 }}>
                  <span style={{ flex: 1 }}>
                    {l.name}{' '}
                    {l.reviewDue && (
                      <span style={{ color: '#e8890c', fontWeight: 600 }}>· Cần ôn lại</span>
                    )}
                    {l.bestScore > 0 && <small> · cao nhất {l.bestScore}%</small>}
                  </span>
                  <small style={{ color: STATUS_COLOR[l.status] }}>{STATUS_LABEL[l.status]}</small>
                  <Link className="btn btn-light" to={`/student/practice?topicId=${l.id}`}>Làm quiz</Link>
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </>
  );
}