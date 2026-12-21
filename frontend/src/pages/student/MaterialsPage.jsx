import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import DocumentChat from '../../components/chat/DocumentChat.jsx';

import {
  deleteDocument,
  getDocument,
  listDocuments,
  uploadDocument,
} from '../../api/documents.js';

import { errorMessage } from '../../api/client.js';
import SubjectShelf from '../../components/common/ClassPicker.jsx';
import DocumentViewer from '../../components/documents/DocumentViewer.jsx';
import formatMath from '../../utils/formatMath.js';

export default function MaterialsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [classId, setClassId] = useState('');
  const [docs, setDocs] = useState([]);
  const [open, setOpen] = useState(null);
  const [chunks, setChunks] = useState([]);
  const [highlightChunkId, setHighlightChunkId] = useState(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
    // Chế độ xem: split = tài liệu và chat song song, doc = phóng to tài liệu, chat = gấp tài liệu lại
  const [view, setView] = useState(() => {
    try { return localStorage.getItem('docView') || 'split'; } catch { return 'split'; }
  });
  const changeView = (v) => {
    setView(v);
    try { localStorage.setItem('docView', v); } catch { /* bỏ qua */ }
  };

  const query = searchParams.get('q') || '';
  const deepDocId = searchParams.get('doc');
  const deepChunkId = searchParams.get('chunk');

  const reload = () =>
    listDocuments(classId)
      .then(setDocs)
      .catch((err) => setError(errorMessage(err)));

  // Tải danh sách tài liệu khi thay đổi môn học.
  useEffect(() => {
    if (!classId) {
      setDocs([]);
      return;
    }

    setError('');

    listDocuments(classId)
      .then(setDocs)
      .catch((err) => setError(errorMessage(err)));
  }, [classId]);

  // Mở tài liệu từ đường dẫn chia sẻ hoặc kết quả tìm kiếm.
  useEffect(() => {
    if (!deepDocId) return;

    let cancelled = false;

    getDocument(deepDocId)
      .then((result) => {
        if (cancelled) return;

        setOpen(result);
        setChunks(result.chunks || []);
        setHighlightChunkId(deepChunkId || null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(errorMessage(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [deepDocId, deepChunkId]);

  // Tải tài liệu lên.
  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';

    if (!file || !classId) return;

    setUploading(true);
    setError('');

    try {
      await uploadDocument(classId, file);
      await reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  // Xóa tài liệu cá nhân.
  const onDelete = async (d) => {
    if (!window.confirm(`Xóa "${d.fileName}"?`)) return;

    try {
      await deleteDocument(d.id);
      setDocs((list) => list.filter((x) => x.id !== d.id));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  // Tự động cập nhật khi tài liệu đang tải lên hoặc xử lý.
  useEffect(() => {
    if (!docs?.some((d) => ['uploaded', 'processing'].includes(d.processStatus))) {
      return undefined;
    }

    const t = setInterval(reload, 3000);

    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docs]);

  // Lọc tài liệu theo từ khóa tìm kiếm.
  const visibleDocs = useMemo(() => {
    const keyword = query.trim().toLowerCase();

    if (!keyword) return docs;

    return docs.filter((d) =>
      (d.fileName || '').toLowerCase().includes(keyword)
    );
  }, [docs, query]);

  // Mở tài liệu.
  const openDoc = async (d) => {
    try {
      setError('');

      const result = await getDocument(d.id);

      setOpen(result);
      setChunks(result.chunks || []);
      setHighlightChunkId(null);

      setSearchParams({});
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  // Đóng tài liệu đang xem.
  const closeDoc = () => {
    setOpen(null);
    setChunks([]);
    setHighlightChunkId(null);
    setSearchParams({});
  };

  return (
    <div className="page materials-page">
      <div hidden={!!open}>
        <div className="page-header">
          <div>
            <h1>Tài liệu học tập</h1>
            <p>Quản lý và xem tài liệu học tập của em.</p>
          </div>
        </div>

        {error && (
          <div className="alert alert-error">
            {error}
          </div>
        )}

        <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <SubjectShelf
            value={classId}
            onChange={setClassId}
          />

          <label
            className="btn btn-light"
            style={{ display: 'inline-block', marginLeft: 12 }}
          >
            {uploading ? 'Đang tải lên...' : '+ Tải tài liệu của em'}
            <input
              type="file"
              hidden
              accept=".pdf,.docx,.png,.jpg,.jpeg"
              onChange={onUpload}
              disabled={uploading || !classId}
            />
          </label>
        </div>

        {!classId ? (
          <div className="empty-state">
            <p>Vui lòng chọn môn học để xem tài liệu.</p>
          </div>
        ) : visibleDocs.length === 0 ? (
          <div className="empty-state">
            <p>
              {query
                ? 'Không tìm thấy tài liệu phù hợp.'
                : 'Chưa có tài liệu nào trong môn học này.'}
            </p>
          </div>
        ) : (
                    <div className="shelf">
            {visibleDocs.map((d) => {
              const ready = d.processStatus === 'ready';
              const failed = d.processStatus === 'failed';
              return (
                <div className={`book${failed ? ' book-failed' : ''}`} key={d.id}>
                  <button
                    type="button"
                    className="book-open"
                    onClick={() => openDoc(d)}
                    disabled={!ready}
                    title={`${d.fileName} · ${d.scope === 'personal' ? 'Tài liệu cá nhân' : 'Tài liệu môn học'}`}
                  >
                    <span className="book-icon">{failed ? '⚠️' : ready ? '📖' : '⏳'}</span>
                    <span className="book-name">{d.fileName}</span>
                  </button>
                  {/* Tài liệu ổn thì không hiện gì thêm, chỉ báo khi đang xử lý hoặc lỗi */}
                  {!ready && (
                    <small className="book-status">{failed ? 'Lỗi xử lý' : 'Đang xử lý...'}</small>
                  )}
                  {d.scope === 'personal' && (
                    <button
                      type="button"
                      className="book-del"
                      title="Xóa tài liệu"
                      aria-label={`Xóa ${d.fileName}`}
                      onClick={() => onDelete(d)}
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {open && (
        <div className="document-view">
          <div className="row" style={{ marginBottom: 16 }}>
            <button className="btn btn-light" onClick={closeDoc}>
              ← Quay lại
            </button>
          </div>

                    <div className={`doc-split view-${view}`}>
            <div className="doc-pane">
              <DocumentViewer doc={open.document} view={view} onViewChange={changeView} />
            </div>

            {/* Tài liệu gấp lại: còn quyển sách mang tên tài liệu */}
            <button type="button" className="doc-book" onClick={() => changeView('split')}>
              <span style={{ fontSize: 26 }}>📖</span>
              <span className="doc-book-name">{open.document.fileName}</span>
              <small>Bấm để mở tài liệu</small>
            </button>

            <div className="chat-pane">
              <DocumentChat key={open.document.id} classId={open.document.classId??classId} documentId={open.document.id} />
            </div>

            {/* Chat thu lại khi phóng to tài liệu */}
            <button type="button" className="chat-fold" onClick={() => changeView('split')}>
              <span style={{ fontSize: 22 }}>💬</span>
              <span>Hỏi đáp về tài liệu</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}