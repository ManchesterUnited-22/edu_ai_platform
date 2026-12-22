export default function BookShelf({ docs, onOpen, onDelete, emptyText }) {
  if (docs.length === 0) {
    return <div className="empty-state"><p>{emptyText}</p></div>;
  }
  return (
    <div className="shelf">
      {docs.map((d) => {
        const ready = d.processStatus === 'ready';
        const failed = d.processStatus === 'failed';
        return (
          <div className={`book${failed ? ' book-failed' : ''}`} key={d.id}>
            <button
              type="button"
              className="book-open"
              onClick={() => onOpen(d)}
              disabled={!ready}
              title={`${d.fileName} · ${d.scope === 'personal' ? 'Tài liệu cá nhân' : 'Tài liệu môn học'}`}
            >
              <span className="book-icon">{failed ? '⚠️' : ready ? '📖' : '⏳'}</span>
              <span className="book-name">{d.fileName}</span>
            </button>
            {!ready && (
              <small className="book-status">{failed ? 'Lỗi xử lý' : 'Đang xử lý...'}</small>
            )}
            {onDelete && d.scope === 'personal' && (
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
  );
}