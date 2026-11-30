// Xem và sửa các đoạn (chunk) đã trích xuất từ tài liệu, trước khi duyệt/xuất bản
import { useEffect, useState } from 'react';
import { getDocument, updateChunk } from '../../api/documents.js';
import { errorMessage } from '../../api/client.js';

export default function ChunkEditor({ doc, onChanged }) {
  const [chunks, setChunks] = useState(null);
  const [drafts, setDrafts] = useState({}); // chunkId -> văn bản đang sửa dở
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const locked = doc.publishStatus === 'published';

  useEffect(() => {
    setChunks(null);
    setDrafts({});
    getDocument(doc.id)
      .then((r) => setChunks(r.chunks))
      .catch((err) => setError(errorMessage(err)));
  }, [doc.id]);

  const save = async (chunk) => {
    const text = drafts[chunk.id].trim();
    if (!text) return setError('Nội dung đoạn không được để trống');
    setSavingId(chunk.id);
    setError('');
    try {
      await updateChunk(doc.id, chunk.id, text);
      setChunks((cs) => cs.map((c) => (c.id === chunk.id ? { ...c, text } : c)));
      setDrafts((d) => {
        const next = { ...d };
        delete next[chunk.id];
        return next;
      });
      onChanged(); // tài liệu "đã duyệt" bị sửa sẽ về "nháp", làm mới trạng thái
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div style={{ marginTop: 12 }}>
      {locked && <p className="error">Tài liệu đang xuất bản. Hãy thu hồi trước khi sửa nội dung.</p>}
      {error && <p className="error">{error}</p>}
      {!chunks && !error && <p>Đang tải các đoạn...</p>}
      {chunks?.length === 0 && <p>Tài liệu chưa có đoạn nào.</p>}
      {chunks?.map((c) => {
        const dirty = drafts[c.id] !== undefined;
        return (
          <div className="card" key={c.id}>
            <small>Đoạn {c.chunkIndex + 1}{c.pageNumber ? ` · trang ${c.pageNumber}` : ''}</small>
            <textarea
              style={{ width: '100%', marginTop: 6 }}
              rows={6}
              maxLength={5000}
              disabled={locked}
              value={dirty ? drafts[c.id] : c.text}
              onChange={(e) => setDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
            />
            {dirty && (
              <div className="row" style={{ marginTop: 6 }}>
                <button className="btn" disabled={savingId === c.id} onClick={() => save(c)}>
                  {savingId === c.id ? 'Đang lưu...' : 'Lưu đoạn'}
                </button>
                <button
                  className="btn btn-light"
                  disabled={savingId === c.id}
                  onClick={() => setDrafts((d) => { const next = { ...d }; delete next[c.id]; return next; })}
                >
                  Hoàn tác
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}