import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function LandingPage() {
  const { user, loading } = useAuth();

  return (
    <main className="page-shell">
      <section className="journal-card" aria-labelledby="landing-heading">
        <h1 id="landing-heading" className="brand-title">
          Welcome to My Diary
        </h1>
        <p className="lead-text">
          A calm, private journal space for your personal thoughts, dated memories, and voice-assisted reflections — kept strictly between you and your account.
        </p>

        {!loading && user ? (
          <div className="actions-row">
            <Link to="/write-your-diary" className="btn btn-primary">
              Open your diary ({user.username})
            </Link>
          </div>
        ) : (
          <div className="actions-row">
            <Link to="/signup" className="btn btn-primary">
              Create account
            </Link>
            <Link to="/login" className="btn btn-secondary">
              Log in
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
