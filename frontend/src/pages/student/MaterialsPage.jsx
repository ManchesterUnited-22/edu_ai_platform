import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getContent, listContents } from '../../api/contents.js';
import { listDocuments } from '../../api/documents.js';
import { errorMessage } from '../../api/client.js';
import ClassPicker from '../../components/common/ClassPicker.jsx';
import DocumentViewer from '../../components/documents/DocumentViewer.jsx';
import ContentBody from '../../components/editor/ContentBody.jsx';

const TYPE_LABEL = (mime) =>
  mime === 'application/pdf' ? 'PDF' : mime.startsWith('image/') ? 'Ảnh' : 'Word';

function OutlineList({ classId, query }) {
  const [items, setItems] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setItems(null);
    setOpenId(null);
    setDetail(null);
    setError('');
    listContents(classId, 'outline').then(setItems).catch((err) => setError(errorMessage(err)));
  }, [classId]);

  const toggle = async (id) => {
    if (openId === id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    setError('');
    try {
      setDetail(await getContent(id));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const visible = useMemo(
    () => (items ?? []).filter((c) => !query || c.title.toLocaleLowerCase('vi-VN').includes(query)),
    [items, query],
  );

  return (
    <>
      {error && <p className="error">{error}</p>}
      {!items && !error && <p>Đang tải...</p>}
      {items?.length === 0 && <p>Giáo viên chưa đăng đề cương nào.</p>}
      {items?.length > 0 && visible.length === 0 && <p>Không tìm thấy đề cương phù hợp.</p>}
      {visible.map((c) => (
        <div className="card" key={c.id}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>
              <strong>{c.title}</strong>
              <br />
              <small>Đăng ngày {c.publishedAt ? new Date(c.publishedAt).toLocaleDateString('vi-VN') : '—'}</small>
            </span>
            <button className="btn" onClick={() => toggle(c.id)}>{openId === c.id ? 'Ẩn' : 'Xem đề cương'}</button>
          </div>
          {openId === c.id && !detail && !error && <p>Đang mở...</p>}
          {openId === c.id && detail && <ContentBody type={detail.type} body={detail.body} />}
        </div>
      ))}
    </>
  );
}

export default function MaterialsPage() {
  const [classId, setClassId] = useState(null);
  const [tab, setTab] = useState('docs');
  const [docs, setDocs] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q')?.trim().toLocaleLowerCase('vi-VN') ?? '';

  useEffect(() => {
    if (!classId) return;
    setDocs(null);
    setOpen(null);
    setError('');
    listDocuments(classId).then(setDocs).catch((err) => setError(errorMessage(err)));
  }, [classId]);
  const visibleDocs = useMemo(() => {
    if (!query) return docs ?? [];
    return (docs ?? []).filter((doc) => doc.fileName.toLocaleLowerCase('vi-VN').includes(query));
  }, [docs, query]);

  return (
    <>
      {open ? (
        <button className="btn btn-light" onClick={() => setOpen(null)}>← Danh sách tài liệu</button>
      ) : (
        <Link to="/student">← Quay lại</Link>
      )}
      <h2>{open ? open.fileName : 'Tài liệu của lớp'}</h2>

      {/* luôn giữ ô chọn lớp để không bị mất lựa chọn khi đang đọc */}
      <div hidden={!!open}><ClassPicker value={classId} onChange={setClassId} /></div>

      {!open && (
        <div className="row" style={{ margin: '8px 0' }}>
          <button className={tab === 'docs' ? 'btn' : 'btn btn-light'} onClick={() => setTab('docs')}>Tài liệu</button>
          <button className={tab === 'outlines' ? 'btn' : 'btn btn-light'} onClick={() => setTab('outlines')}>Đề cương</button>
        </div>
      )}

      {error && <p className="error">{error}</p>}
      {open && <DocumentViewer doc={open} />}

      {!open && tab === 'outlines' && classId && <OutlineList classId={classId} query={query} />}

      {!open && tab === 'docs' && docs?.length === 0 && <p>Giáo viên chưa đăng tài liệu nào.</p>}
      {!open && tab === 'docs' && docs?.length > 0 && visibleDocs.length === 0 && <p>Không tìm thấy tài liệu phù hợp với “{searchParams.get('q')}”.</p>}
      {!open && tab === 'docs' && visibleDocs.map((d) => (
        <div className="card" key={d.id}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>
              <strong>{d.fileName}</strong>{' '}
              <span className="tag">{TYPE_LABEL(d.mimeType)}</span>
              <br />
              <small>Đăng ngày {d.publishedAt ? new Date(d.publishedAt).toLocaleDateString('vi-VN') : '—'}</small>
            </span>
            <button className="btn" onClick={() => setOpen(d)}>Mở tài liệu</button>
          </div>
        </div>
      ))}
    </>
  );
}