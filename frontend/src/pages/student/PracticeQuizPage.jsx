import { useCallback, useEffect, useState } from 'react';
import { createPractice, getPractice, listPractice, submitPractice } from '../../api/practice.js';
import { errorMessage } from '../../api/client.js';
import ClassPicker from '../../components/common/ClassPicker.jsx';
import QuestionCard from '../../components/quiz/QuestionCard.jsx';
import QuizResult from '../../components/quiz/QuizResult.jsx';
import { useSearchParams } from 'react-router-dom';
import BackLink from '../../components/common/BackLink.jsx';
export default function PracticeQuizPage() {
  const [classId, setClassId] = useState(null);
  const [list, setList] = useState(null);
  const [count, setCount] = useState(5);
  const [view, setView] = useState(null);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
    const [searchParams, setSearchParams] = useSearchParams();
  const topicId = searchParams.get('topicId') || undefined;

  const load = useCallback(async () => {
    if (!classId) return;
    try {
      setList(await listPractice(classId));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [classId]);

  useEffect(() => { setView(null); setError(''); load(); }, [load]);

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const show = (data) => { setAnswers({}); setView(data); };
    const create = () => run(async () => {
    show(await createPractice(classId, { count: Number(count), ...(topicId ? { topicId } : {}) }));
    load();
  });
  const open = (id) => run(async () => show(await getPractice(id)));
  const submit = () => run(async () => { setView(await submitPractice(view.practice.id, answers)); load(); });

  if (view?.status === 'submitted') return <QuizResult data={view} onClose={() => setView(null)} />;

  if (view) {
    return (
      <>
        <BackLink onClick={() => setView(null)}>Danh sách bài</BackLink>
        <h2>Làm quiz</h2>
        {view.questions.map((q, i) => (
          <QuestionCard key={q.id} index={i} question={q} selected={answers[q.id]}
            onSelect={(id, idx) => setAnswers((a) => ({ ...a, [id]: idx }))} />
        ))}
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy} onClick={submit}>
          Nộp bài ({Object.keys(answers).length}/{view.questions.length})
        </button>
      </>
    );
  }

  return (
    <>
      <h2>Quiz từ tài liệu của môn</h2>
      <ClassPicker value={classId} onChange={setClassId} />
            {topicId && (
        <div className="card">
          Đang luyện theo bài đã chọn.{' '}
          <button type="button" className="btn btn-light" onClick={() => setSearchParams({})}>
            Bỏ chọn, luyện tổng hợp
          </button>
        </div>
      )}
      <div className="card">
        {list?.quota && <p>Hôm nay còn {list.quota.remaining}/{list.quota.limit} lượt tạo.</p>}
        <div className="row">
          <label>Số câu <input type="number" min={3} max={10} value={count} onChange={(e) => setCount(e.target.value)} /></label>
          <button className="btn" disabled={busy || !classId || list?.quota?.remaining === 0} onClick={create}>
            {busy ? 'Đang tạo...' : 'Tạo quiz'}
          </button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {list?.practiceQuizzes.map((p) => (
        <div className="card" key={p.id}>
          {new Date(p.createdAt).toLocaleString('vi-VN')}{' '}
          <strong>{p.submittedAt ? `${Number(p.score).toFixed(1)}/10` : 'chưa nộp'}</strong>{' '}
          <button className="btn btn-light" onClick={() => open(p.id)}>{p.submittedAt ? 'Xem lại' : 'Làm tiếp'}</button>
        </div>
      ))}
    </>
  );
}