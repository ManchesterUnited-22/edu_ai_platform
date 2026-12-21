import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createPractice, getPractice, listPractice, submitPractice } from '../../api/practice.js';
import { listTopics } from '../../api/topics.js';
import { errorMessage } from '../../api/client.js';
import ClassPicker from '../../components/common/ClassPicker.jsx';
import QuestionCard from '../../components/quiz/QuestionCard.jsx';
import QuizResult from '../../components/quiz/QuizResult.jsx';

// Lưu nháp đáp án vào sessionStorage để không mất bài khi bị out hoặc tải lại trang
const draftKey = (id) => `practiceDraft:${id}`;
const readDraft = (id) => {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey(id))) ?? {};
  } catch {
    return {};
  }
};
const writeDraft = (id, answers) => {
  try {
    sessionStorage.setItem(draftKey(id), JSON.stringify(answers));
  } catch { /* bỏ qua */ }
};
const clearDraft = (id) => {
  try {
    sessionStorage.removeItem(draftKey(id));
  } catch { /* bỏ qua */ }
};

function LessonResults({ items }) {
  if (!items?.length) return null;
  return (
    <div className="card">
      <h3>Kết quả theo bài học</h3>
      {items.map((r) => (
        <p key={r.topicId}>
          <strong>{r.name}</strong>: đúng {r.correct}/{r.total} câu.{' '}
          {r.status === 'completed'
            ? 'Em đã hoàn thành bài này.'
            : 'Chưa hoàn thành: cần đúng từ 70% trên ít nhất 3 câu của bài.'}{' '}
          <small>Nên ôn lại vào {new Date(r.nextReviewAt).toLocaleDateString('vi-VN')}.</small>
        </p>
      ))}
    </div>
  );
}

export default function PracticeQuizPage() {
  const [params] = useSearchParams();
  const [classId, setClassId] = useState(null);
  const [topics, setTopics] = useState([]);
  const [topicId, setTopicId] = useState(params.get('topicId') ?? '');
  const [list, setList] = useState(null); // { practiceQuizzes, quota }
  const [count, setCount] = useState(5);
  const [view, setView] = useState(null); // dữ liệu in_progress hoặc submitted
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!classId) return;
    try {
      setList(await listPractice(classId));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [classId]);

  useEffect(() => { setView(null); load(); }, [load]);

  // Danh sách chương/bài của môn đang chọn
  useEffect(() => {
    if (!classId) return;
    listTopics(classId)
      .then((data) => {
        setTopics(data.topics);
        setTopicId((current) => {
          if (current && data.topics.some((t) => t.id === current)) return current;
          return data.topics.find((t) => t.parentId)?.id ?? data.topics[0]?.id ?? '';
        });
      })
      .catch((err) => setError(errorMessage(err)));
  }, [classId]);

  const chapters = useMemo(
    () => topics
      .filter((t) => !t.parentId)
      .map((c) => ({ ...c, lessons: topics.filter((t) => t.parentId === c.id) })),
    [topics],
  );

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

  const create = (e) => {
    e.preventDefault();
    run(async () => {
      const data = await createPractice(classId, { count: Number(count), topicId });
      setAnswers({});
      setView(data);
      load();
    });
  };

  // Mở bài đã tạo: khôi phục đáp án đã chọn dở (nếu có)
  const open = (id) =>
    run(async () => {
      const data = await getPractice(id);
      setAnswers(readDraft(id));
      setView(data);
    });

  // Nộp xong thì xóa nháp
  const submit = () =>
    run(async () => {
      const id = view.practice.id;
      setView(await submitPractice(id, answers));
      clearDraft(id);
      load();
    });

  const select = (id, idx) => {
    const next = { ...answers, [id]: idx };
    setAnswers(next);
    writeDraft(view.practice.id, next);
  };

  if (view?.status === 'submitted') {
    return (
      <>
        <LessonResults items={view.lessonResults} />
        <QuizResult data={view} onClose={() => setView(null)} />
      </>
    );
  }

  if (view?.status === 'in_progress') {
    const done = Object.keys(answers).length;
    return (
      <>
      <button type="button" className="btn btn-light" onClick={() => setView(null)}>
          ← Danh sách bài
        </button>
        <h2>Luyện tập{view.practice.topic ? `: ${view.practice.topic}` : ''}</h2>
        {view.questions.map((q, i) => (
          <QuestionCard key={q.id} index={i} question={q} selected={answers[q.id]} onSelect={select} />
        ))}
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy} onClick={submit}>
          Nộp bài ({done}/{view.questions.length})
        </button>
      </>
    );
  }

  const quota = list?.quota;
  return (
    <>
      <Link to="/student">← Quay lại</Link>
      <h2>Luyện tập</h2>
      <ClassPicker value={classId} onChange={setClassId} />
      <form className="card" onSubmit={create}>
        <h3>Tạo bài luyện tập mới</h3>
        {quota && <p>Hôm nay còn <strong>{quota.remaining}</strong>/{quota.limit} lượt tạo.</p>}
        <div className="row">
          <label>Số câu{' '}
            <input type="number" min={3} max={10} value={count} onChange={(e) => setCount(e.target.value)} style={{ width: 70 }} />
          </label>
          <select style={{ flex: 1 }} value={topicId} onChange={(e) => setTopicId(e.target.value)} required>
            {chapters.map((c) => (
              <optgroup key={c.id} label={c.name}>
                <option value={c.id}>Cả chương: {c.name}</option>
                {c.lessons.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </optgroup>
            ))}
          </select>
          <button className="btn" disabled={busy || !classId || !topicId || quota?.remaining === 0}>
            {busy ? 'Đang tạo...' : 'Tạo'}
          </button>
        </div>
      </form>
      {error && <p className="error">{error}</p>}

      <h3>Các bài đã tạo</h3>
      {list?.practiceQuizzes.length === 0 && <p>Chưa có bài nào.</p>}
      {list?.practiceQuizzes.map((p) => (
        <div className="card" key={p.id}>
          {p.topic ?? 'Tổng hợp'} · {new Date(p.createdAt).toLocaleString('vi-VN')}{' '}
          {p.submittedAt ? <strong>· {Number(p.score).toFixed(1)}/10</strong> : <em>· chưa nộp</em>}{' '}
          <button className="btn btn-light" onClick={() => open(p.id)}>{p.submittedAt ? 'Xem lại' : 'Làm tiếp'}</button>
        </div>
      ))}
    </>
  );
}