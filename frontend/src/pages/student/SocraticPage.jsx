import { useEffect, useState } from 'react';
import BackLink from '../../components/common/BackLink.jsx';
import { listDocuments } from '../../api/documents.js';
import { askSocratic } from '../../api/socratic.js';
import { errorMessage } from '../../api/client.js';
import { AnswerText } from '../../components/chat/ChatBox.jsx';
import CitationCard from '../../components/chat/CitationCard.jsx';
import SubjectShelf from '../../components/common/SubjectShelf.jsx';
import BookShelf from '../../components/documents/BookShelf.jsx';

const MAX_MESSAGES = 12; // khớp giới hạn của backend

export default function SocraticPage() {
  const [classId, setClassId] = useState('');
  const [docs, setDocs] = useState([]);
  const [doc, setDoc] = useState(null); // tài liệu đang làm việc
  const [problem, setProblem] = useState('');
  const [started, setStarted] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [related, setRelated] = useState([]);
  const [hint, setHint] = useState(null);

  const clearChat = () => {
    setStarted(false);
    setMessages([]);
    setProblem('');
    setText('');
    setNotice('');
    setRelated([]);
    setHint(null);
  };

  // Đổi môn: bỏ tài liệu đang chọn, nạp lại danh sách sách của môn đó
  useEffect(() => {
    setDoc(null);
    clearChat();
    setDocs([]);
    if (!classId) return undefined;
    let cancelled = false;
    listDocuments(classId)
      .then((list) => {
        // Chỉ tài liệu đã xử lý xong mới làm việc được
        if (!cancelled) setDocs(list.filter((d) => d.processStatus === 'ready'));
      })
      .catch((err) => !cancelled && setNotice(errorMessage(err)));
    return () => { cancelled = true; };
  }, [classId]);

  const pickDoc = (d) => {
    clearChat();
    setDoc(d);
  };

  const call = async (history) => {
    setBusy(true);
    setNotice('');
    setRelated([]);
    try {
      const data = await askSocratic(classId, problem, history, doc.id);
      if (data.refused) {
        // Bị từ chối (an toàn / tiêm lệnh / ngoài tài liệu): hiện thông báo, không đưa vào lịch sử
        setNotice(data.reply);
        setRelated(data.relatedTopics ?? []);
        return false;
      }
      setMessages([
        ...history,
        { role: 'tutor', content: data.reply, citations: data.citations ?? [] },
      ]);
      setHint(data.hintLevel);
      return true;
    } catch (err) {
      setNotice(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const start = async (e) => {
    e.preventDefault();
    const ok = await call([]);
    if (ok) setStarted(true);
  };

  const send = async (e) => {
    e.preventDefault();
    const history = [...messages, { role: 'student', content: text.trim() }];
    setMessages(history);
    setText('');
    const ok = await call(history);
    if (!ok) setMessages(messages); // hoàn lại để em sửa và gửi lại
  };

  const full = messages.length >= MAX_MESSAGES;

  return (
    <>
      <BackLink to="/student" />
      <h2>Giải bài từng bước (Socratic)</h2>
      <p>
        Chọn môn và tài liệu em đang học. Gia sư sẽ gợi ý dần dựa trên đúng tài liệu đó
        để em tự tìm ra đáp án, không đưa kết quả cuối.
      </p>

      <SubjectShelf value={classId} onChange={setClassId} />

      {/* Bước 2: chọn sách trên kệ của môn */}
      {classId && !doc && (
        <>
          <h3>Chọn tài liệu</h3>
          <BookShelf
            docs={docs}
            onOpen={pickDoc}
            emptyText="Môn này chưa có tài liệu sẵn sàng. Hãy tải tài liệu ở mục Tài liệu."
          />
        </>
      )}

      {/* Bước 3: nhập đề bài */}
      {doc && !started && (
        <form className="card" onSubmit={start}>
          <p>
            📖 <strong>{doc.fileName}</strong>{' '}
            <button type="button" className="btn btn-light" onClick={() => setDoc(null)}>
              Đổi tài liệu
            </button>
          </p>
          <textarea
            rows={4}
            placeholder="Nhập đề bài (ví dụ: Tìm các khoảng đơn điệu của hàm số y = x³ − 3x)"
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            minLength={5}
            maxLength={1500}
            required
          />
          <button className="btn" disabled={busy}>{busy ? 'Đang suy nghĩ...' : 'Bắt đầu'}</button>
        </form>
      )}

      {/* Bước 4: hội thoại */}
      {doc && started && (
        <div className="card">
          <p>📖 <small>{doc.fileName}</small></p>
          <p><strong>Đề bài:</strong> {problem}</p>
          {hint && <small>Mức gợi ý hiện tại: {hint}/3</small>}
          <div className="chat">
            {messages.map((m, i) => (
              <div key={i} className={`bubble ${m.role}`}>
                <small>{m.role === 'student' ? 'Em' : 'Gia sư'}</small>
                {m.role === 'tutor'
                  ? <AnswerText text={m.content} itemKey={`s${i}`} />
                  : <p>{m.content}</p>}
                {m.role === 'tutor' && m.citations?.length > 0 && (
                  <div className="citations">
                    {m.citations.map((c) => (
                      <CitationCard key={c.chunkId} citation={c} anchorId={`cite-s${i}-${c.index}`} />
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && <p><em>Gia sư đang suy nghĩ...</em></p>}
          </div>

          {full ? (
            <p>Đã đạt giới hạn hội thoại cho bài này. Hãy bắt đầu bài mới.</p>
          ) : (
            <form onSubmit={send} className="row">
              <input
                style={{ flex: 1 }}
                placeholder="Em nghĩ gì / đã thử gì?"
                value={text}
                maxLength={1000}
                onChange={(e) => setText(e.target.value)}
                required
              />
              <button className="btn" disabled={busy || !text.trim()}>Gửi</button>
            </form>
          )}
          <button className="btn btn-light" onClick={clearChat}>Bài mới</button>
          <button className="btn btn-light" onClick={() => { clearChat(); setDoc(null); }}>
            Đổi tài liệu
          </button>
        </div>
      )}

      {notice && <p className="error">{notice}</p>}
      {related.length > 0 && (
        <ul>{related.map((t) => <li key={t.id}>{t.name}</li>)}</ul>
      )}
    </>
  );
}