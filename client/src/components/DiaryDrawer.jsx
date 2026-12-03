import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

export function DiaryDrawer({
  open,
  entries,
  loading,
  error,
  onRetry,
  onClose,
  onRequestDelete,
}) {
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    closeBtnRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Your Diaries"
      >
        <div className="drawer-header">
          <h2 className="section-title" style={{ margin: 0, fontSize: '1.9rem' }}>
            Your Diaries
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-outline"
            onClick={onClose}
            aria-label="Close Your Diaries menu"
          >
            Close
          </button>
        </div>

        {loading && (
          <p className="lead-text" role="status">
            Loading your saved entries...
          </p>
        )}

        {!loading && error && (
          <div className="banner banner--error" role="alert">
            <p style={{ margin: '0 0 0.6rem' }}>{error}</p>
            <button type="button" className="btn btn-outline" onClick={onRetry}>
              Retry
            </button>
          </div>
        )}

        {!loading && !error && entries.length === 0 && (
          <div className="banner banner--info" role="status">
            No diaries found yet. Write your first entry on the page and save it to see it here.
          </div>
        )}

        {!loading && !error && entries.length > 0 && (
          <ul className="entry-list">
            {entries.map((entry) => (
              <li key={entry.id} className="entry-item">
                <Link
                  to={`/diary/${entry.id}`}
                  className="entry-item__link"
                  onClick={onClose}
                >
                  <span className="entry-item__title">{entry.diaryName}</span>
                  <span className="entry-item__date">{entry.datetime}</span>
                </Link>
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  onClick={() => onRequestDelete(entry)}
                  aria-label={`Delete ${entry.diaryName}`}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
