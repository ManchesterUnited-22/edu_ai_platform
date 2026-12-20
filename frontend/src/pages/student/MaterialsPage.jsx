import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getDocument, listDocuments } from '../../api/documents.js';
import { errorMessage } from '../../api/client.js';
import ClassPicker from '../../components/common/ClassPicker.jsx';
import DocumentViewer from '../../components/documents/DocumentViewer.jsx';
import formatMath from '../../utils/formatMath.js';

const TYPE_LABEL = (mime) =>
  mime === 'application/pdf' ? 'PDF' : mime?.startsWith('image/') ? 'Ảnh' : 'Word';

export default function MaterialsPage() {
  const [classId, setClassId] = useState(null);
  const [docs, setDocs] = useState(null);
  const [open, setOpen] = useState(null); // { document meta }
  const [chunks, setChunks] = useState(null);
  const [highlightChunkId, setHighlightChunkId] = useState(null);
  const [error, setError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q')?.trim().toLocaleLowerCase('vi-VN') ?? '';
  const deepDocId = searchParams.get('doc');
  const deepChunkId = searchParams.get('chunk');

  useEffect(() => {
    if (!classId) return;
    setDocs(null);
    setError('');
    listDocuments(classId).then(setDocs).catch((err) => setError(errorMessage(err)));
  }, [classId]);

  // Deep-link từ citation: ?doc=...&chunk=...
  useEffect(() => {
    if (!deepDocId) return;
    setError('');
    getDocument(deepDocId)
      .then(({ document, chunks: c }) => {
        setOpen(document);
        setChunks(c);
        setHighlightChunkId(deepChunkId);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [deepDocId, deepChunkId]);

  const openDoc = async (d) => {
    setError('');
    setHighlightChunkId(null);
    try {
      const { document, chunks: c } = await getDocument(d.id);
      setOpen(document);
      setChunks(c);
      setSearchParams({}); // xóa deep-link cũ
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const closeDoc = () => {
    setOpen(null);
    setChunks(null);
    setHighlightChunkId(null);
    setSearchParams({});
  };

  const visibleDocs = useMemo(() => {
    if (!query) return docs ?? [];
    return (docs ?? []).filter((doc) =>
      doc.fileName.toLocaleLowerCase('vi-VN').includes(query),
    );
  }, [docs, query]);

  const highlightChunk = chunks?.find((c) => c.id === highlightChunkId);

  return (
    <>
      {open ? (
        <button className="btn btn-light" onClick={closeDoc}>← Danh sách tài liệu</button>
      ) : (
        <Link to="/student">← Quay lại</Link>
      )}
      <h2>{open ? open.fileName : 'Tài liệu học tập'}</h2>

      <div hidden={!!open}>
        <ClassPicker value={classId} onChange={setClassId} />
      </div>

      {error && <p className="error">{error}</p>}

      {open && (
        <>
          {highlightChunk && (
            <div className="card" style={{ borderLeft: '4px solid #5046e5', marginBottom: 12 }}>
              <small>
                Đoạn trích dẫn
                {highlightChunk.pageNumber != null ? ` · trang ${highlightChunk.pageNumber}` : ''}
              </small>
              <p>{formatMath(highlightChunk.text)}</p>
            </div>
          )}
          <DocumentViewer doc={open} />
        </>
      )}

      {!open && docs?.length === 0 && <p>Chưa có tài liệu nào trong môn này.</p>}
      {!open && docs?.length > 0 && visibleDocs.length === 0 && (
        <p>Không tìm thấy tài liệu phù hợp.</p>
      )}
      {!open &&
        visibleDocs.map((d) => (
          <div className="card" key={d.id}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>
                <strong>{d.fileName}</strong>{' '}
                <span className="tag">{TYPE_LABEL(d.mimeType)}</span>
                {d.scope === 'personal' && <span className="tag">Cá nhân</span>}
                <br />
                <small>
                  {d.publishedAt
                    ? `Đăng ${new Date(d.publishedAt).toLocaleDateString('vi-VN')}`
                    : d.scope === 'personal'
                      ? 'Tài liệu của em'
                      : '—'}
                </small>
              </span>
              <button className="btn" onClick={() => openDoc(d)}>Mở tài liệu</button>
            </div>
          </div>
        ))}
    </>
  );
}