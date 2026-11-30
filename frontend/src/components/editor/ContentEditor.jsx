// Trình chỉnh sửa đề cương / outline bài giảng / câu hỏi
import { useState } from 'react';

const toLines = (arr = []) => arr.join('\n');
const fromLines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const fromCsv = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
const LETTERS = ['A', 'B', 'C', 'D'];

// Dữ liệu gốc -> state của form (mảng chuyển thành chuỗi nhiều dòng)
const INIT = {
  outline: ({ title, body }) => ({
    title,
    summary: body.summary,
    sections: body.sections.map((s) => ({
      heading: s.heading,
      points: toLines(s.points),
      keyTerms: (s.keyTerms ?? []).join(', '),
    })),
  }),
  lecture_outline: ({ title, body }) => ({
    title,
    objectives: toLines(body.objectives),
    sections: body.sections.map((s) => ({
      title: s.title,
      minutes: s.minutes,
      points: toLines(s.points),
      activity: s.activity ?? '',
    })),
  }),
  question: (q) => ({
    text: q.text,
    options: [...q.options],
    correctIndex: q.correctIndex,
    explanation: q.explanation ?? '',
    topic: q.topic ?? '',
    difficulty: q.difficulty,
  }),
};

// State của form -> payload PATCH (giữ nguyên các trường như sourceDocumentIds, durationMinutes)
const BUILD = {
  outline: (d, item) => ({
    title: d.title.trim(),
    body: {
      ...item.body,
      summary: d.summary.trim(),
      sections: d.sections.map((s) => ({
        heading: s.heading.trim(),
        points: fromLines(s.points),
        keyTerms: fromCsv(s.keyTerms),
      })),
    },
  }),
  lecture_outline: (d, item) => ({
    title: d.title.trim(),
    body: {
      ...item.body,
      objectives: fromLines(d.objectives),
      sections: d.sections.map((s) => ({
        title: s.title.trim(),
        minutes: Number(s.minutes),
        points: fromLines(s.points),
        activity: s.activity.trim(),
      })),
    },
  }),
  question: (d) => ({
    text: d.text.trim(),
    options: d.options.map((o) => o.trim()),
    correctIndex: d.correctIndex,
    explanation: d.explanation.trim(),
    topic: d.topic.trim(),
    difficulty: Number(d.difficulty),
  }),
};

const wide = { width: '100%' };

/**
 * item: với outline/lecture_outline là {title, body} (lấy từ getContent), với question là object câu hỏi.
 * onSave(patch): nhận payload đúng định dạng PATCH của backend.
 */
export default function ContentEditor({ type, item, saving = false, onSave, onCancel }) {
  const [d, setD] = useState(() => INIT[type](item));
  const set = (key, value) => setD((cur) => ({ ...cur, [key]: value }));
  const setSection = (i, key, value) =>
    setD((cur) => ({
      ...cur,
      sections: cur.sections.map((s, idx) => (idx === i ? { ...s, [key]: value } : s)),
    }));
  const removeSection = (i) =>
    setD((cur) => ({ ...cur, sections: cur.sections.filter((_, idx) => idx !== i) }));
  const addSection = () =>
    setD((cur) => ({
      ...cur,
      sections: [
        ...cur.sections,
        type === 'outline'
          ? { heading: '', points: '', keyTerms: '' }
          : { title: '', minutes: 10, points: '', activity: '' },
      ],
    }));

  const submit = (e) => {
    e.preventDefault();
    onSave(BUILD[type](d, item));
  };

  const actions = (
    <div className="row" style={{ marginTop: 12 }}>
      <button className="btn" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</button>
      <button type="button" className="btn btn-light" disabled={saving} onClick={onCancel}>Hủy</button>
    </div>
  );

  if (type === 'question') {
    return (
      <form onSubmit={submit}>
        <label>Câu hỏi
          <textarea style={wide} rows={3} minLength={5} maxLength={500} required value={d.text} onChange={(e) => set('text', e.target.value)} />
        </label>
        {d.options.map((o, i) => (
          <div className="row" key={i} style={{ alignItems: 'center', marginTop: 6 }}>
            <input type="radio" name="correct" checked={d.correctIndex === i} onChange={() => set('correctIndex', i)} title="Đáp án đúng" />
            <strong>{LETTERS[i]}.</strong>
            <input style={{ flex: 1 }} required maxLength={300} value={o}
              onChange={(e) => set('options', d.options.map((x, idx) => (idx === i ? e.target.value : x)))} />
          </div>
        ))}
        <small>Chọn nút tròn ở đáp án đúng. Bốn phương án phải khác nhau.</small>
        <label style={{ display: 'block', marginTop: 8 }}>Lời giải
          <textarea style={wide} rows={2} maxLength={800} value={d.explanation} onChange={(e) => set('explanation', e.target.value)} />
        </label>
        <div className="row" style={{ marginTop: 8 }}>
          <input style={{ flex: 1 }} placeholder="Chủ đề" maxLength={100} value={d.topic} onChange={(e) => set('topic', e.target.value)} />
          <select value={d.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
            <option value={1}>Dễ</option><option value={2}>Vừa</option><option value={3}>Khó</option>
          </select>
        </div>
        {actions}
      </form>
    );
  }

  const isOutline = type === 'outline';
  return (
    <form onSubmit={submit}>
      <label>Tiêu đề
        <input style={wide} required maxLength={200} value={d.title} onChange={(e) => set('title', e.target.value)} />
      </label>
      {isOutline ? (
        <label style={{ display: 'block', marginTop: 8 }}>Tóm tắt
          <textarea style={wide} rows={3} required maxLength={2000} value={d.summary} onChange={(e) => set('summary', e.target.value)} />
        </label>
      ) : (
        <label style={{ display: 'block', marginTop: 8 }}>Mục tiêu <small>(mỗi dòng một mục tiêu)</small>
          <textarea style={wide} rows={3} required value={d.objectives} onChange={(e) => set('objectives', e.target.value)} />
        </label>
      )}
      {d.sections.map((s, i) => (
        <div className="card" key={i}>
          <div className="row" style={{ alignItems: 'center' }}>
            <input style={{ flex: 1 }} required maxLength={200}
              placeholder={isOutline ? 'Tiêu đề mục' : 'Tên phần'}
              value={isOutline ? s.heading : s.title}
              onChange={(e) => setSection(i, isOutline ? 'heading' : 'title', e.target.value)} />
            {!isOutline && (
              <label>Phút{' '}
                <input type="number" min={1} max={180} required style={{ width: 70 }} value={s.minutes}
                  onChange={(e) => setSection(i, 'minutes', e.target.value)} />
              </label>
            )}
            <button type="button" className="btn btn-light" disabled={d.sections.length <= 1} onClick={() => removeSection(i)}>Xóa mục</button>
          </div>
          <label style={{ display: 'block', marginTop: 8 }}>Ý chính <small>(mỗi dòng một ý)</small>
            <textarea style={wide} rows={4} required value={s.points} onChange={(e) => setSection(i, 'points', e.target.value)} />
          </label>
          {isOutline ? (
            <input style={{ ...wide, marginTop: 8 }} placeholder="Từ khóa, cách nhau bằng dấu phẩy" value={s.keyTerms} onChange={(e) => setSection(i, 'keyTerms', e.target.value)} />
          ) : (
            <input style={{ ...wide, marginTop: 8 }} placeholder="Hoạt động (không bắt buộc)" maxLength={500} value={s.activity} onChange={(e) => setSection(i, 'activity', e.target.value)} />
          )}
        </div>
      ))}
      <button type="button" className="btn btn-light" onClick={addSection}>+ Thêm mục</button>
      {actions}
    </form>
  );
}