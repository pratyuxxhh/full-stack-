import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export function getConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProd = nodeEnv === 'production';

  const mongodbUri =
    process.env.MONGODB_URI ||
    (isProd ? '' : 'mongodb://127.0.0.1:27017/mydiary');

  const sessionSecret =
    process.env.SESSION_SECRET ||
    (isProd ? '' : 'dev-only-session-secret-change-in-production');

  if (isProd && !mongodbUri) {
    throw new Error('MONGODB_URI environment variable is required in production.');
  }
  if (isProd && (!sessionSecret || sessionSecret.length < 32)) {
    throw new Error('SESSION_SECRET (min 32 chars) is required in production.');
  }

  return {
    port: Number(process.env.PORT) || 5000,
    nodeEnv,
    isProd,
    mongodbUri,
    sessionSecret,
    clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    cookieSecure: process.env.COOKIE_SECURE === 'true' || isProd,
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || (nodeEnv === 'test' ? 4 : 12),
  };
}
