import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { AppRoutes } from '../App.jsx';
import { setCsrfToken } from '../services/api.js';

function createFetchMock(initialState = {}) {
  const state = {
    user: initialState.user || null,
    entries: initialState.entries || [],
    failNextSave: initialState.failNextSave || false,
    failNextLogin: initialState.failNextLogin || false,
    takenUsernames: new Set(initialState.takenUsernames || ['takenuser']),
  };

  const mockFetch = vi.fn(async (url, options = {}) => {
    const method = (options.method || 'GET').toUpperCase();
    const path = url.toString();

    const json = (status, data) => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => data,
    });

    if (path === '/api/auth/csrf') {
      return json(200, { csrfToken: 'test-csrf-token' });
    }

    if (path === '/api/auth/session') {
      return json(200, {
        authenticated: Boolean(state.user),
        user: state.user,
        csrfToken: 'test-csrf-token',
      });
    }

    if (path.startsWith('/api/users/check-username')) {
      const u = new URL(`http://localhost${path}`).searchParams.get('username') || '';
      const taken = state.takenUsernames.has(u);
      return json(200, {
        valid: true,
        available: !taken,
        message: taken ? 'That username is already taken.' : 'Username is available.',
      });
    }

    if (path === '/api/auth/register' && method === 'POST') {
      const body = JSON.parse(options.body);
      if (state.takenUsernames.has(body.username)) {
        return json(409, { error: 'That username is already taken.' });
      }
      state.user = { id: 'u1', username: body.username, email: body.email };
      return json(201, { user: state.user, csrfToken: 'test-csrf-token' });
    }

    if (path === '/api/auth/login' && method === 'POST') {
      if (state.failNextLogin) {
        return json(401, {
          error: 'Invalid username or password. Please check your credentials and try again.',
        });
      }
      const body = JSON.parse(options.body);
      state.user = { id: 'u1', username: body.username, email: `${body.username}@example.com` };
      return json(200, { user: state.user, csrfToken: 'test-csrf-token' });
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      state.user = null;
      return json(200, { message: 'Logged out' });
    }

    if (path === '/api/diaries' && method === 'GET') {
      if (!state.user) return json(401, { error: 'Unauthorized' });
      return json(200, { entries: state.entries });
    }

    if (path.startsWith('/api/diaries/check-name') && method === 'GET') {
      if (!state.user) return json(401, { error: 'Unauthorized' });
      const title = new URL(`http://localhost${path}`).searchParams.get('diaryName') || '';
      const exists = state.entries.some((e) => e.diaryName === title);
      return json(200, {
        valid: true,
        available: !exists,
        message: exists
          ? 'You already have an entry with this title.'
          : 'Title is available.',
      });
    }

    if (path === '/api/diaries' && method === 'POST') {
      if (!state.user) return json(401, { error: 'Unauthorized' });
      if (state.failNextSave) {
        state.failNextSave = false;
        return json(500, { error: 'Temporary server error while saving.' });
      }
      const body = JSON.parse(options.body);
      const created = {
        id: `entry-${state.entries.length + 1}`,
        diaryName: body.diaryName,
        datetime: body.datetime,
        body: body.body,
      };
      state.entries = [created, ...state.entries];
      return json(201, { entry: created });
    }

    if (path.startsWith('/api/diaries/') && method === 'GET') {
      if (!state.user) return json(401, { error: 'Unauthorized' });
      const id = path.split('/').pop();
      const found = state.entries.find((e) => e.id === id);
      if (!found) return json(404, { error: 'Diary entry not found.' });
      return json(200, { entry: found });
    }

    if (path.startsWith('/api/diaries/') && method === 'DELETE') {
      if (!state.user) return json(401, { error: 'Unauthorized' });
      const id = path.split('/').pop();
      state.entries = state.entries.filter((e) => e.id !== id);
      return json(200, { deletedId: id });
    }

    return json(404, { error: 'Not found' });
  });

  return { mockFetch, state };
}

function renderApp(initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('My Diary React Application Flows', () => {
  beforeEach(() => {
    setCsrfToken(null);
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
  });

  it('renders landing page with clear Create account and Log in actions', async () => {
    const { mockFetch } = createFetchMock();
    vi.stubGlobal('fetch', mockFetch);

    renderApp(['/']);

    expect(await screen.findByRole('heading', { name: /welcome to my diary/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create account/i })).toHaveAttribute('href', '/signup');
    expect(screen.getByRole('link', { name: /log in/i })).toHaveAttribute('href', '/login');
  });

  it('redirects unauthenticated users from protected workspace to login', async () => {
    const { mockFetch } = createFetchMock();
    vi.stubGlobal('fetch', mockFetch);

    renderApp(['/write-your-diary']);

    expect(await screen.findByRole('heading', { name: /log in to my diary/i })).toBeInTheDocument();
  });

  it('validates sign-up fields and navigates to writing workspace on success', async () => {
    const user = userEvent.setup();
    const { mockFetch } = createFetchMock();
    vi.stubGlobal('fetch', mockFetch);

    renderApp(['/signup']);

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/fix the highlighted fields/i);

    await user.type(screen.getByLabelText(/username/i), 'maya_diary');
    await user.type(screen.getByLabelText(/email address/i), 'maya@example.com');
    await user.type(screen.getByLabelText(/password/i), 'SuperSecret8!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('heading', { name: /hello, maya_diary/i })).toBeInTheDocument();
  });

  it('preserves draft on save failure, saves entry, browses drawer, reads details, and cancels/confirms delete', async () => {
    const user = userEvent.setup();
    const { mockFetch } = createFetchMock({
      user: { id: 'u1', username: 'maya_diary', email: 'maya@example.com' },
      entries: [],
      failNextSave: true,
    });
    vi.stubGlobal('fetch', mockFetch);

    renderApp(['/write-your-diary']);
    expect(await screen.findByRole('heading', { name: /hello, maya_diary/i })).toBeInTheDocument();

    // Open empty drawer first
    await user.click(screen.getByRole('button', { name: /your diaries/i }));
    expect(await screen.findByText(/no diaries found/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /close your diaries menu/i }));

    // Fill form and trigger failed save
    await user.type(screen.getByLabelText(/entry title/i), 'Winter Morning');
    await user.type(screen.getByLabelText(/dear diary/i), 'First line{enter}Second line');
    await user.click(screen.getByRole('button', { name: /save diary entry/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/temporary server error/i);
    // Draft must remain intact!
    expect(screen.getByLabelText(/entry title/i)).toHaveValue('Winter Morning');
    expect(screen.getByLabelText(/dear diary/i)).toHaveValue('First line\nSecond line');

    // Retry save -> succeeds
    await user.click(screen.getByRole('button', { name: /save diary entry/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/saved "Winter Morning"/i);

    // Open drawer and test cancel delete then confirm delete
    await user.click(screen.getByRole('button', { name: /your diaries/i }));
    expect(await screen.findByText('Winter Morning')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete winter morning/i }));
    const dialog = await screen.findByRole('dialog', { name: /delete diary entry/i });
    await user.click(within(dialog).getByRole('button', { name: /keep entry/i }));
    expect(screen.queryByRole('dialog', { name: /delete diary entry/i })).not.toBeInTheDocument();
    expect(screen.getByText('Winter Morning')).toBeInTheDocument();

    // Open entry detail page and confirm multi-line body renders
    await user.click(screen.getByRole('link', { name: /winter morning/i }));
    expect(await screen.findByRole('heading', { name: 'Winter Morning' })).toBeInTheDocument();
    expect(screen.getByText(/First line\s+Second line/)).toBeInTheDocument();

    // Return to workspace and delete for real
    await user.click(screen.getByRole('link', { name: /back to writing workspace/i }));
    await user.click(await screen.findByRole('button', { name: /your diaries/i }));
    await user.click(await screen.findByRole('button', { name: /delete winter morning/i }));
    const confirmDialog = await screen.findByRole('dialog', { name: /delete diary entry/i });
    await user.click(within(confirmDialog).getByRole('button', { name: /delete entry/i }));

    await waitFor(() => {
      expect(screen.getByText(/no diaries found/i)).toBeInTheDocument();
    });
  });

  it('supports voice dictation when browser supports SpeechRecognition and falls back cleanly when unsupported', async () => {
    const user = userEvent.setup();
    const { mockFetch } = createFetchMock({
      user: { id: 'u1', username: 'voice_user', email: 'v@example.com' },
    });
    vi.stubGlobal('fetch', mockFetch);

    // First test unsupported fallback
    const { unmount } = renderApp(['/write-your-diary']);
    expect(await screen.findByRole('heading', { name: /hello, voice_user/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /start voice typing/i }));
    expect(await screen.findByText(/voice dictation is not supported/i)).toBeInTheDocument();
    unmount();

    // Now mock SpeechRecognition
    let activeRec = null;
    class MockSpeechRecognition {
      constructor() {
        activeRec = this;
      }
      start() {
        this.onstart?.();
      }
      stop() {
        this.onend?.();
      }
    }
    window.SpeechRecognition = MockSpeechRecognition;

    renderApp(['/write-your-diary']);
    await screen.findByRole('heading', { name: /hello, voice_user/i });

    await user.click(screen.getByRole('button', { name: /start voice typing/i }));
    expect(screen.getByRole('button', { name: /stop voice typing/i })).toBeInTheDocument();

    await act(async () => {
      activeRec.onresult({
        resultIndex: 0,
        results: [
          Object.assign([{ transcript: 'Today was peaceful.' }], { isFinal: true }),
        ],
      });
    });

    await waitFor(() => {
      expect(screen.getByLabelText(/dear diary/i)).toHaveValue('Today was peaceful.');
    });

    await user.click(screen.getByRole('button', { name: /stop voice typing/i }));
    expect(screen.getByLabelText(/dear diary/i)).toHaveValue('Today was peaceful.');
  });
});
