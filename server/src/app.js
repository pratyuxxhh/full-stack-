import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getConfig } from './config/env.js';
import { verifyCsrf } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createDiaryRouter } from './routes/diaryRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SESSION_COOKIE_NAME = 'mydiary.sid';

export function createApp(options = {}) {
  const config = { ...getConfig(), ...options.config };
  const app = express();

  if (config.isProd) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: config.isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ["'self'", 'https://fonts.gstatic.com'],
              scriptSrc: ["'self'"],
              imgSrc: ["'self'", 'data:'],
            },
          }
        : false,
    })
  );

  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '128kb' }));

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
  };

  const sessionConfig = {
    name: SESSION_COOKIE_NAME,
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: cookieOptions,
  };

  if (options.sessionStore) {
    sessionConfig.store = options.sessionStore;
  } else if (options.useMongoSessionStore !== false) {
    sessionConfig.store = MongoStore.create({
      mongoUrl: config.mongodbUri,
      collectionName: 'sessions',
      ttl: 60 * 60 * 24 * 7,
      autoRemove: 'native',
    });
  }

  app.use(session(sessionConfig));

  if (options.enableRateLimit !== false && config.nodeEnv !== 'test') {
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 50,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many authentication attempts. Please try again later.' },
    });
    app.use('/api/auth/login', authLimiter);
    app.use('/api/auth/register', authLimiter);
    app.use('/api/users/check-username', authLimiter);
  }

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Protect all mutating /api routes with session-bound CSRF validation
  app.use('/api', verifyCsrf);

  app.use(
    '/api',
    createAuthRouter({
      bcryptRounds: config.bcryptRounds,
      cookieName: SESSION_COOKIE_NAME,
      cookieOptions: {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.cookieSecure,
        path: '/',
      },
    })
  );

  app.use('/api', createDiaryRouter());

  // Serve built React client in production when present
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  if (config.isProd && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      return res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
