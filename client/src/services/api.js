let csrfTokenCache = null;

export class ApiError extends Error {
  constructor(message, { status = 500, fieldErrors = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function setCsrfToken(token) {
  csrfTokenCache = token || null;
}

async function ensureCsrfToken() {
  if (csrfTokenCache) return csrfTokenCache;
  const response = await fetch('/api/auth/csrf', {
    method: 'GET',
    credentials: 'include',
  });
  const data = await response.json().catch(() => ({}));
  if (data?.csrfToken) {
    csrfTokenCache = data.csrfToken;
  }
  return csrfTokenCache;
}

async function request(path, { method = 'GET', body, retryCsrf = true } = {}) {
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
  const headers = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (isMutating) {
    const token = await ensureCsrfToken();
    if (token) {
      headers['X-CSRF-Token'] = token;
    }
  }

  const response = await fetch(path, {
    method,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  // If CSRF token was stale (e.g. server restarted or session rotated), refresh once and retry
  if (response.status === 403 && isMutating && retryCsrf) {
    csrfTokenCache = null;
    await ensureCsrfToken();
    return request(path, { method, body, retryCsrf: false });
  }

  if (data?.csrfToken) {
    csrfTokenCache = data.csrfToken;
  }

  if (!response.ok) {
    throw new ApiError(data?.error || 'Request failed. Please try again.', {
      status: response.status,
      fieldErrors: data?.fieldErrors || {},
    });
  }

  return data;
}

export const api = {
  getSession: () => request('/api/auth/session'),
  checkUsername: (username) =>
    request(`/api/users/check-username?username=${encodeURIComponent(username)}`),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  logout: async () => {
    const res = await request('/api/auth/logout', { method: 'POST' });
    csrfTokenCache = null;
    return res;
  },
  listDiaries: () => request('/api/diaries'),
  checkDiaryName: (diaryName) =>
    request(`/api/diaries/check-name?diaryName=${encodeURIComponent(diaryName)}`),
  createDiary: (payload) => request('/api/diaries', { method: 'POST', body: payload }),
  getDiary: (id) => request(`/api/diaries/${encodeURIComponent(id)}`),
  deleteDiary: (id) => request(`/api/diaries/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
