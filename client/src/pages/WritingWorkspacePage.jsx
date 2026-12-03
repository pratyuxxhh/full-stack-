import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, ApiError } from '../services/api.js';
import { DiaryDrawer } from '../components/DiaryDrawer.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { useSpeechDictation } from '../hooks/useSpeechDictation.js';

function getTodayIsoDate() {
  return new Date().toLocaleDateString('en-CA');
}

export function WritingWorkspacePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [diaryName, setDiaryName] = useState('');
  const [datetime, setDatetime] = useState(getTodayIsoDate);
  const [body, setBody] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [nameStatus, setNameStatus] = useState(null);
  const [saveBanner, setSaveBanner] = useState(() =>
    location.state?.welcomeNewUser
      ? { type: 'success', text: 'Your account is ready! Start writing your first diary entry below.' }
      : null
  );
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [entries, setEntries] = useState([]);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [entriesError, setEntriesError] = useState('');

  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const appendDictatedText = useCallback((chunk) => {
    setBody((prev) => {
      if (!prev) return chunk;
      const needsSpace = !/[\s\n]$/.test(prev);
      return `${prev}${needsSpace ? ' ' : ''}${chunk}`;
    });
    setFieldErrors((prev) => ({ ...prev, body: undefined }));
  }, []);

  const dictation = useSpeechDictation({ onAppendText: appendDictatedText });

  const loadEntries = useCallback(async () => {
    setEntriesLoading(true);
    setEntriesError('');
    try {
      const data = await api.listDiaries();
      setEntries(data.entries || []);
    } catch (err) {
      setEntriesError(
        err instanceof ApiError
          ? err.message
          : 'Could not load your saved diaries. Please try again.'
      );
    } finally {
      setEntriesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    const trimmed = diaryName.trim();
    if (!trimmed) {
      setNameStatus(null);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.checkDiaryName(trimmed);
        if (!cancelled) {
          setNameStatus({ available: res.available, message: res.message });
        }
      } catch {
        if (!cancelled) setNameStatus(null);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [diaryName]);

  async function handleSave(event) {
    event.preventDefault();
    setSaveBanner(null);

    const errors = {};
    if (!diaryName.trim()) {
      errors.diaryName = 'Entry title is required.';
    }
    if (!datetime.trim()) {
      errors.datetime = 'Entry date is required.';
    }
    if (!body.trim()) {
      errors.body = 'Diary entry body cannot be empty.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSaveBanner({
        type: 'error',
        text: 'Please fill in the title, date, and body before saving.',
      });
      return;
    }

    if (dictation.listening) {
      dictation.stop();
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const result = await api.createDiary({
        diaryName: diaryName.trim(),
        datetime: datetime.trim(),
        body,
      });

      // Clear draft only after server confirms save
      setDiaryName('');
      setDatetime(getTodayIsoDate());
      setBody('');
      setNameStatus(null);

      await loadEntries();
      setSaveBanner({
        type: 'success',
        text: `Saved "${result.entry.diaryName}" to your diary.`,
        entryId: result.entry.id,
      });
    } catch (err) {
      // Preserve draft in form on failure (REQ-010)
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors || {});
        setSaveBanner({ type: 'error', text: err.message });
      } else {
        setSaveBanner({
          type: 'error',
          text: 'Failed to save your entry. Your draft is still here — please try again.',
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.deleteDiary(pendingDelete.id);
      const removedTitle = pendingDelete.diaryName;
      setPendingDelete(null);
      await loadEntries();
      setSaveBanner({
        type: 'success',
        text: `Deleted "${removedTitle}" from your diary.`,
      });
    } catch (err) {
      setPendingDelete(null);
      setSaveBanner({
        type: 'error',
        text:
          err instanceof ApiError
            ? err.message
            : 'Could not delete the entry. Please try again.',
      });
    } finally {
      setDeleting(false);
    }
  }

  async function handleLogout() {
    if (dictation.listening) {
      dictation.stop();
    }
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true, state: { loggedOut: true } });
  }

  return (
    <main className="page-shell page-shell--top">
      <header className="workspace-header">
        <div>
          <h1 className="workspace-greeting">Hello, {user?.username}</h1>
          <p className="workspace-sub">Write today&apos;s thoughts in your private diary</p>
        </div>

        <div className="actions-row">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setDrawerOpen(true);
              loadEntries();
            }}
          >
            Your Diaries
            <span className="badge-count" aria-label={`${entries.length} saved entries`}>
              {entries.length}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? 'Logging out...' : 'Log out'}
          </button>
        </div>
      </header>

      <section
        className="journal-card journal-card--wide journal-card--paper"
        aria-labelledby="write-entry-heading"
      >
        <h2 id="write-entry-heading" className="section-title">
          Write a diary entry
        </h2>

        {saveBanner && (
          <div
            className={`banner ${saveBanner.type === 'success' ? 'banner--success' : 'banner--error'}`}
            role={saveBanner.type === 'success' ? 'status' : 'alert'}
          >
            <span>{saveBanner.text}</span>{' '}
            {saveBanner.entryId && (
              <Link to={`/diary/${saveBanner.entryId}`}>Open entry</Link>
            )}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSave} noValidate>
          <div className="field-row">
            <div className="field-group">
              <label htmlFor="diary-title" className="field-label">
                Entry title
              </label>
              <input
                id="diary-title"
                name="diaryName"
                type="text"
                placeholder="e.g. Rainy Evening Walk"
                className={`field-input ${fieldErrors.diaryName ? 'field-input--error' : ''}`}
                value={diaryName}
                onChange={(e) => {
                  setDiaryName(e.target.value);
                  if (fieldErrors.diaryName) {
                    setFieldErrors((prev) => ({ ...prev, diaryName: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.diaryName)}
                required
              />
              {fieldErrors.diaryName ? (
                <span className="field-error">{fieldErrors.diaryName}</span>
              ) : (
                nameStatus && (
                  <span
                    className={nameStatus.available ? 'field-hint field-hint--ok' : 'field-error'}
                    role="status"
                  >
                    {nameStatus.message}
                  </span>
                )
              )}
            </div>

            <div className="field-group">
              <label htmlFor="diary-date" className="field-label">
                Date
              </label>
              <input
                id="diary-date"
                name="datetime"
                type="date"
                className={`field-input ${fieldErrors.datetime ? 'field-input--error' : ''}`}
                value={datetime}
                onChange={(e) => {
                  setDatetime(e.target.value);
                  if (fieldErrors.datetime) {
                    setFieldErrors((prev) => ({ ...prev, datetime: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.datetime)}
                required
              />
              {fieldErrors.datetime && (
                <span className="field-error">{fieldErrors.datetime}</span>
              )}
            </div>
          </div>

          <div className="dictation-box">
            <div>
              <strong>Voice dictation</strong>{' '}
              <span className="field-hint">
                {dictation.supported
                  ? '(English US — optional)'
                  : '(Unavailable in this browser — typed writing works normally)'}
              </span>
            </div>
            <button
              type="button"
              className={`btn ${dictation.listening ? 'btn-mic--active' : 'btn-mic'}`}
              onClick={dictation.toggle}
              aria-pressed={dictation.listening}
            >
              {dictation.listening ? 'Stop voice typing' : 'Start voice typing'}
            </button>
          </div>

          {dictation.statusMessage && !dictation.errorMessage && (
            <div className="field-hint field-hint--ok" role="status">
              {dictation.statusMessage}
              {dictation.interimText ? ` "${dictation.interimText}"` : ''}
            </div>
          )}

          {dictation.errorMessage && (
            <div className="banner banner--info" role="status" style={{ marginBottom: 0 }}>
              {dictation.errorMessage}
            </div>
          )}

          <div className="field-group">
            <label htmlFor="diary-body" className="field-label">
              Dear Diary
            </label>
            <textarea
              id="diary-body"
              name="body"
              placeholder="Write your thoughts here..."
              className={`field-textarea ${fieldErrors.body ? 'field-textarea--error' : ''}`}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (fieldErrors.body) {
                  setFieldErrors((prev) => ({ ...prev, body: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.body)}
              required
            />
            {fieldErrors.body && <span className="field-error">{fieldErrors.body}</span>}
          </div>

          <div className="actions-row" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving entry...' : 'Save diary entry'}
            </button>
          </div>
        </form>
      </section>

      <DiaryDrawer
        open={drawerOpen}
        entries={entries}
        loading={entriesLoading}
        error={entriesError}
        onRetry={loadEntries}
        onClose={() => setDrawerOpen(false)}
        onRequestDelete={(entry) => setPendingDelete(entry)}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete diary entry?"
        message={
          pendingDelete
            ? `Are you sure you want to permanently delete "${pendingDelete.diaryName}" (${pendingDelete.datetime})?`
            : ''
        }
        confirmLabel="Delete entry"
        cancelLabel="Keep entry"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </main>
  );
}
