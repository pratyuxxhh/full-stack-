import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ensureCsrfToken, requireAuth } from '../middleware/auth.js';
import {
  validateLoginInput,
  validateRegistrationInput,
  validateUsernameFormat,
} from '../utils/validation.js';

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      return resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((err) => {
      if (err) return reject(err);
      return resolve();
    });
  });
}

function destroySession(req) {
  return new Promise((resolve, reject) => {
    req.session.destroy((err) => {
      if (err) return reject(err);
      return resolve();
    });
  });
}

export function createAuthRouter({ bcryptRounds, cookieName, cookieOptions }) {
  const router = Router();

  router.get('/auth/csrf', async (req, res, next) => {
    try {
      const csrfToken = ensureCsrfToken(req);
      await saveSession(req);
      return res.json({ csrfToken });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/auth/session', async (req, res, next) => {
    try {
      const csrfToken = ensureCsrfToken(req);
      if (!req.session?.userId) {
        await saveSession(req);
        return res.json({ authenticated: false, user: null, csrfToken });
      }

      const user = await User.findById(req.session.userId).select('username email createdAt');
      if (!user) {
        await destroySession(req);
        res.clearCookie(cookieName, cookieOptions);
        return res.json({ authenticated: false, user: null, csrfToken: null });
      }

      await saveSession(req);
      return res.json({
        authenticated: true,
        user: {
          id: user._id.toString(),
          username: user.username,
          email: user.email,
        },
        csrfToken,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/auth/me', requireAuth, async (req, res, next) => {
    try {
      const user = await User.findById(req.session.userId).select('username email createdAt');
      if (!user) {
        await destroySession(req);
        res.clearCookie(cookieName, cookieOptions);
        return res.status(401).json({ error: 'Session is no longer valid. Please log in.' });
      }
      return res.json({
        user: {
          id: user._id.toString(),
          username: user.username,
          email: user.email,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/users/check-username', async (req, res, next) => {
    try {
      const check = validateUsernameFormat(req.query.username);
      if (!check.valid) {
        return res.json({
          valid: false,
          available: false,
          message: check.error,
        });
      }

      const existing = await User.exists({ username: check.value });
      if (existing) {
        return res.json({
          valid: true,
          available: false,
          message: 'That username is already taken. Please choose another.',
        });
      }

      return res.json({
        valid: true,
        available: true,
        message: 'Username is available.',
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/register', async (req, res, next) => {
    try {
      const validation = validateRegistrationInput(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        });
      }

      const { username, email, password } = validation.data;
      const existing = await User.exists({ username });
      if (existing) {
        return res.status(409).json({
          error: 'That username is already taken. Please choose another.',
          fieldErrors: { username: 'That username is already taken. Please choose another.' },
        });
      }

      const passwordHash = await bcrypt.hash(password, bcryptRounds);
      const user = await User.create({
        username,
        email,
        passwordHash,
      });

      await regenerateSession(req);
      req.session.userId = user._id.toString();
      req.session.username = user.username;
      const csrfToken = ensureCsrfToken(req);
      await saveSession(req);

      return res.status(201).json({
        message: 'Account created successfully.',
        user: {
          id: user._id.toString(),
          username: user.username,
          email: user.email,
        },
        csrfToken,
      });
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({
          error: 'That username is already taken. Please choose another.',
          fieldErrors: { username: 'That username is already taken. Please choose another.' },
        });
      }
      return next(err);
    }
  });

  router.post('/auth/login', async (req, res, next) => {
    try {
      const validation = validateLoginInput(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        });
      }

      const { username, password } = validation.data;
      const user = await User.findOne({ username }).select('+passwordHash');

      // Always verify against bcrypt even on missing user to reduce timing differences
      const dummyHash =
        '$2b$10$C6UzMDM.H6dfI/f/IKcEeO6V6b4wY7nP1c9L4rB3xK8Q0uM1x5W6e';
      const passwordMatches = user
        ? await bcrypt.compare(password, user.passwordHash)
        : await bcrypt.compare(password, dummyHash).then(() => false);

      if (!user || !passwordMatches) {
        return res.status(401).json({
          error: 'Invalid username or password. Please check your credentials and try again.',
        });
      }

      await regenerateSession(req);
      req.session.userId = user._id.toString();
      req.session.username = user.username;
      const csrfToken = ensureCsrfToken(req);
      await saveSession(req);

      return res.json({
        message: 'Logged in successfully.',
        user: {
          id: user._id.toString(),
          username: user.username,
          email: user.email,
        },
        csrfToken,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/logout', async (req, res, next) => {
    try {
      if (req.session) {
        await destroySession(req);
      }
      res.clearCookie(cookieName, cookieOptions);
      return res.json({ message: 'You have been logged out.' });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
