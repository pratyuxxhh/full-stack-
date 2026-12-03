import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import mongoose from 'mongoose';
import session from 'express-session';
import { createApp } from '../src/app.js';

const SYSTEM_MONGOD_PATHS = [
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
  'mongod',
];

function findMongodBinary() {
  for (const candidate of SYSTEM_MONGOD_PATHS) {
    if (candidate === 'mongod' || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'mongod';
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function waitForMongodReady(proc, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let outputTail = '';

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`Timed out waiting for mongod to start. Output: ${outputTail.slice(-400)}`));
      }
    }, timeoutMs);

    const onData = (chunk) => {
      const text = chunk.toString();
      outputTail = (outputTail + text).slice(-2000);
      if (!settled && text.includes('Waiting for connections')) {
        settled = true;
        clearTimeout(timer);
        resolve();
      }
    };

    proc.stdout?.on('data', onData);
    proc.stderr?.on('data', onData);

    proc.once('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    proc.once('exit', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`mongod exited early with code ${code}. Output: ${outputTail.slice(-400)}`));
      }
    });
  });
}

let mongodProcess = null;
let tempDbDir = null;

export async function startTestDatabase() {
  if (process.env.MONGODB_TEST_URI) {
    await mongoose.connect(process.env.MONGODB_TEST_URI);
    return process.env.MONGODB_TEST_URI;
  }

  const port = await getFreePort();
  tempDbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mydiary-test-db-'));
  const binary = findMongodBinary();

  mongodProcess = spawn(
    binary,
    ['--dbpath', tempDbDir, '--port', String(port), '--bind_ip', '127.0.0.1'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  await waitForMongodReady(mongodProcess);
  const uri = `mongodb://127.0.0.1:${port}/mydiary_test`;
  await mongoose.connect(uri);
  return uri;
}

export async function clearTestDatabase() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function stopTestDatabase() {
  await mongoose.disconnect();
  if (mongodProcess) {
    mongodProcess.kill();
    mongodProcess = null;
  }
  if (tempDbDir && fs.existsSync(tempDbDir)) {
    try {
      fs.rmSync(tempDbDir, { recursive: true, force: true });
    } catch {
      // Ignore Windows file-lock delay on temp cleanup
    }
    tempDbDir = null;
  }
}

export function createTestApp() {
  return createApp({
    sessionStore: new session.MemoryStore(),
    enableRateLimit: false,
    config: {
      nodeEnv: 'test',
      isProd: false,
      cookieSecure: false,
      bcryptRounds: 4,
      sessionSecret: 'test-session-secret-at-least-32-chars-long',
      clientOrigin: 'http://localhost:5173',
    },
  });
}

export async function getCsrfToken(agent) {
  const res = await agent.get('/api/auth/csrf');
  return res.body.csrfToken;
}
