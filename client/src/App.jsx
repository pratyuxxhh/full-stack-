import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { DecorativeCircles } from './components/DecorativeCircles.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { SignUpPage } from './pages/SignUpPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { WritingWorkspacePage } from './pages/WritingWorkspacePage.jsx';
import { EntryDetailPage } from './pages/EntryDetailPage.jsx';

function NotFoundPage() {
  return (
    <main className="page-shell">
      <section className="journal-card">
        <h1 className="section-title">Page not found</h1>
        <p className="lead-text">
          We couldn&apos;t find that page in My Diary.
        </p>
        <div className="actions-row">
          <Link to="/" className="btn btn-primary">
            Go to home
          </Link>
          <Link to="/write-your-diary" className="btn btn-outline">
            Open writing workspace
          </Link>
        </div>
      </section>
    </main>
  );
}

export function AppRoutes() {
  return (
    <>
      <DecorativeCircles />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/signin" element={<Navigate to="/signup" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/write-your-diary"
          element={
            <ProtectedRoute>
              <WritingWorkspacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/diary/:id"
          element={
            <ProtectedRoute>
              <EntryDetailPage />
            </ProtectedRoute>
          }
        />
        <Route path="/diary/view" element={<Navigate to="/write-your-diary" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
