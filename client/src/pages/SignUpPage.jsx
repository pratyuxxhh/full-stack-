import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, ApiError } from '../services/api.js';

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function SignUpPage() {
  const { user, loading: authLoading, register } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [usernameStatus, setUsernameStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameStatus(null);
      return undefined;
    }
    if (!USERNAME_REGEX.test(trimmed)) {
      setUsernameStatus({
        available: false,
        message:
          'Username must be 3–30 characters (letters, numbers, dots, underscores, or hyphens).',
      });
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.checkUsername(trimmed);
        if (!cancelled) {
          setUsernameStatus({ available: res.available, message: res.message });
        }
      } catch {
        if (!cancelled) setUsernameStatus(null);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  if (!authLoading && user) {
    return <Navigate to="/write-your-diary" replace />;
  }

  function validateClient() {
    const errors = {};
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUsername) {
      errors.username = 'Username is required.';
    } else if (!USERNAME_REGEX.test(trimmedUsername)) {
      errors.username =
        'Username must be 3–30 characters and use only letters, numbers, dots, underscores, or hyphens.';
    }

    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    }

    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError('Please fix the highlighted fields and try again.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await register({
        username: username.trim(),
        email: email.trim(),
        password,
      });
      navigate('/write-your-diary', {
        replace: true,
        state: { welcomeNewUser: true },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors || {});
        setFormError(err.message);
      } else {
        setFormError('Unable to create your account right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="journal-card" aria-labelledby="signup-heading">
        <h1 id="signup-heading" className="section-title">
          Create your account
        </h1>
        <p className="lead-text">
          Set up a private diary account to start writing and saving entries.
        </p>

        {formError && (
          <div className="banner banner--error" role="alert">
            {formError}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="signup-username" className="field-label">
              Username
            </label>
            <input
              id="signup-username"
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
              aria-describedby={fieldErrors.username ? 'signup-username-error' : 'signup-username-status'}
              required
            />
            {fieldErrors.username ? (
              <span id="signup-username-error" className="field-error">
                {fieldErrors.username}
              </span>
            ) : (
              usernameStatus && (
                <span
                  id="signup-username-status"
                  className={usernameStatus.available ? 'field-hint field-hint--ok' : 'field-error'}
                  role="status"
                >
                  {usernameStatus.message}
                </span>
              )
            )}
          </div>

          <div className="field-group">
            <label htmlFor="signup-email" className="field-label">
              Email address
            </label>
            <input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              className={`field-input ${fieldErrors.email ? 'field-input--error' : ''}`}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
              required
            />
            {fieldErrors.email && (
              <span id="signup-email-error" className="field-error">
                {fieldErrors.email}
              </span>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="signup-password" className="field-label">
              Password
            </label>
            <input
              id="signup-password"
              name="password"
              type="password"
              autoComplete="new-password"
              className={`field-input ${fieldErrors.password ? 'field-input--error' : ''}`}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby="signup-password-help"
              required
            />
            <span id="signup-password-help" className="field-hint">
              Use at least 8 characters.
            </span>
            {fieldErrors.password && (
              <span className="field-error">{fieldErrors.password}</span>
            )}
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <div className="auth-footer">
          <Link to="/">Back to home</Link>
          <span>
            Already have an account? <Link to="/login">Log in</Link>
          </span>
        </div>
      </section>
    </main>
  );
}
