import mongoose from 'mongoose';
import { getConfig } from './config/env.js';
import { createApp } from './app.js';

async function start() {
  const config = getConfig();

  await mongoose.connect(config.mongodbUri);
  console.log('Connected to MongoDB');

  const app = createApp({ config });
  app.listen(config.port, () => {
    console.log(`My Diary server listening on http://localhost:${config.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
