import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ApiError } from '../services/api.js';

export function LoginPage() {
  const { user, loading: authLoading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loggedOut = Boolean(location.state?.loggedOut);
  const redirectMessage = location.state?.from
    ? 'Please log in to view your diary.'
    : '';

  if (!authLoading && user) {
    return <Navigate to="/write-your-diary" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const errors = {};
    if (!username.trim()) errors.username = 'Username is required.';
    if (!password) errors.password = 'Password is required.';

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please enter both your username and password.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await login({ username: username.trim(), password });
      const destination = location.state?.from || '/write-your-diary';
      navigate(destination, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors || {});
        setFormError(err.message);
      } else {
        setFormError('Unable to log in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="journal-card" aria-labelledby="login-heading">
        <h1 id="login-heading" className="section-title">
          Log in to My Diary
        </h1>
        <p className="lead-text">
          Welcome back. Enter your credentials to open your private diary.
        </p>

        {loggedOut && !formError && (
          <div className="banner banner--success" role="status">
            You have been logged out safely.
          </div>
        )}

        {redirectMessage && !loggedOut && !formError && (
          <div className="banner banner--info" role="status">
            {redirectMessage}
          </div>
        )}

        {formError && (
          <div className="banner banner--error" role="alert">
            {formError}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="login-username" className="field-label">
              Username
            </label>
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              className={`field-input ${fieldErrors.username ? 'field-input--error' : ''}`}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (fieldErrors.username) {
                  setFieldErrors((prev) => ({ ...prev, username: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.username)}
              required
            />
            {fieldErrors.username && (
              <span className="field-error">{fieldErrors.username}</span>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="login-password" className="field-label">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              className={`field-input ${fieldErrors.password ? 'field-input--error' : ''}`}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              required
            />
            {fieldErrors.password && (
              <span className="field-error">{fieldErrors.password}</span>
            )}
          </div>

          <button type="submit" className="btn btn-secondary" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <div className="auth-footer">
          <Link to="/">Back to home</Link>
          <span>
            New here? <Link to="/signup">Create account</Link>
          </span>
        </div>
      </section>
    </main>
  );
}
