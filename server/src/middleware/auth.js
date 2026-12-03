import crypto from 'node:crypto';

export function ensureCsrfToken(req) {
  if (!req.session) {
    return null;
  }
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
}

export function verifyCsrf(req, res, next) {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    return next();
  }

  const sessionToken = req.session?.csrfToken;
  const headerToken = req.get('x-csrf-token');

  if (!sessionToken || typeof headerToken !== 'string') {
    return res.status(403).json({
      error: 'Security token missing or expired. Please refresh the page and try again.',
    });
  }

  const expectedBuf = Buffer.from(sessionToken, 'utf8');
  const actualBuf = Buffer.from(headerToken, 'utf8');

  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return res.status(403).json({
      error: 'Invalid security token. Please refresh the page and try again.',
    });
  }

  return next();
}

export function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({
      error: 'Please log in to access your diary.',
    });
  }
  return next();
}
