import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../services/api.js';

export function EntryDetailPage() {
  const { id } = useParams();
  const [entry, setEntry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function fetchEntry() {
      setLoading(true);
      setError('');
      try {
        const data = await api.getDiary(id);
        if (!cancelled) {
          setEntry(data.entry);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Could not load this diary entry. Please try again.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchEntry();
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <main className="page-shell page-shell--top">
      <article className="journal-card journal-card--wide journal-card--paper">
        <div className="actions-row" style={{ marginBottom: '1.25rem' }}>
          <Link to="/write-your-diary" className="btn btn-outline">
            Back to writing workspace
          </Link>
        </div>

        {loading && (
          <p className="lead-text" role="status">
            Opening your diary entry...
          </p>
        )}

        {!loading && error && (
          <div className="banner banner--error" role="alert">
            <p style={{ margin: '0 0 0.75rem' }}>{error}</p>
            <Link to="/write-your-diary" className="btn btn-primary">
              Return to your workspace
            </Link>
          </div>
        )}

        {!loading && !error && entry && (
          <>
            <h1 className="section-title">{entry.diaryName}</h1>
            <div className="entry-detail__meta">Date: {entry.datetime}</div>
            <div className="entry-detail__body">{entry.body}</div>
          </>
        )}
      </article>
    </main>
  );
}
