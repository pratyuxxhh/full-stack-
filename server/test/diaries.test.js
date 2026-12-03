import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { DiaryEntry } from '../src/models/DiaryEntry.js';
import { runLegacyMigrationAudit } from '../src/scripts/migrateLegacy.js';
import {
  clearTestDatabase,
  createTestApp,
  getCsrfToken,
  startTestDatabase,
  stopTestDatabase,
} from './dbHelper.js';

async function registerAuthenticatedAgent(app, username) {
  const agent = request.agent(app);
  const csrf = await getCsrfToken(agent);
  const res = await agent
    .post('/api/auth/register')
    .set('X-CSRF-Token', csrf)
    .send({
      username,
      email: `${username}@example.com`,
      password: 'Password123!',
    });
  return { agent, csrf: res.body.csrfToken, user: res.body.user };
}

describe('Diary CRUD, Ownership Isolation, and Migration', () => {
  let app;

  beforeAll(async () => {
    await startTestDatabase();
    app = createTestApp();
  }, 60000);

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  it('denies unauthenticated access to all diary endpoints', async () => {
    const agent = request.agent(app);
    const csrf = await getCsrfToken(agent);

    expect((await agent.get('/api/diaries')).status).toBe(401);
    expect((await agent.get('/api/diaries/check-name?diaryName=Test')).status).toBe(401);
    expect(
      (
        await agent
          .post('/api/diaries')
          .set('X-CSRF-Token', csrf)
          .send({ diaryName: 'Test', datetime: '2026-12-03', body: 'Hello' })
      ).status
    ).toBe(401);
    expect((await agent.get(`/api/diaries/${new mongoose.Types.ObjectId()}`)).status).toBe(401);
    expect(
      (
        await agent
          .delete(`/api/diaries/${new mongoose.Types.ObjectId()}`)
          .set('X-CSRF-Token', csrf)
      ).status
    ).toBe(401);
  });

  it('creates, validates, lists, reads with line breaks, and deletes entries for the owner', async () => {
    const { agent, csrf } = await registerAuthenticatedAgent(app, 'writer_one');

    // Rejects invalid date and empty body
    const badRes = await agent
      .post('/api/diaries')
      .set('X-CSRF-Token', csrf)
      .send({
        diaryName: '',
        datetime: '2026-02-30',
        body: '   ',
      });
    expect(badRes.status).toBe(400);
    expect(badRes.body.fieldErrors.diaryName).toBeTruthy();
    expect(badRes.body.fieldErrors.datetime).toBeTruthy();
    expect(badRes.body.fieldErrors.body).toBeTruthy();

    // Creates entry with multi-line body
    const multiLineBody = 'Line one\n\nLine two with   spacing\nLine three';
    const createRes = await agent
      .post('/api/diaries')
      .set('X-CSRF-Token', csrf)
      .send({
        diaryName: 'Rainy Day',
        datetime: '2026-12-03',
        body: multiLineBody,
      });

    expect(createRes.status).toBe(201);
    const entryId = createRes.body.entry.id;

    // Duplicate title for same user is rejected
    const checkDup = await agent.get('/api/diaries/check-name?diaryName=Rainy%20Day');
    expect(checkDup.body.available).toBe(false);

    const dupCreate = await agent
      .post('/api/diaries')
      .set('X-CSRF-Token', csrf)
      .send({
        diaryName: 'Rainy Day',
        datetime: '2026-12-03',
        body: 'Duplicate attempt',
      });
    expect(dupCreate.status).toBe(409);

    // List returns entry
    const listRes = await agent.get('/api/diaries');
    expect(listRes.status).toBe(200);
    expect(listRes.body.entries).toHaveLength(1);
    expect(listRes.body.entries[0].diaryName).toBe('Rainy Day');

    // Read returns full body with preserved line breaks
    const readRes = await agent.get(`/api/diaries/${entryId}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.entry.body).toBe(multiLineBody);
    expect(readRes.body.entry.datetime).toBe('2026-12-03');

    // Delete removes entry
    const delRes = await agent
      .delete(`/api/diaries/${entryId}`)
      .set('X-CSRF-Token', csrf);
    expect(delRes.status).toBe(200);

    const readAfterDel = await agent.get(`/api/diaries/${entryId}`);
    expect(readAfterDel.status).toBe(404);
  });

  it('enforces strict cross-account isolation on list, duplicate-check, read, create, and delete', async () => {
    const userA = await registerAuthenticatedAgent(app, 'owner_a');
    const userB = await registerAuthenticatedAgent(app, 'owner_b');

    // User A creates an entry
    const aCreate = await userA.agent
      .post('/api/diaries')
      .set('X-CSRF-Token', userA.csrf)
      .send({
        diaryName: 'Shared Title',
        datetime: '2026-12-03',
        body: 'Private thoughts of User A',
      });
    expect(aCreate.status).toBe(201);
    const aEntryId = aCreate.body.entry.id;

    // User B checks the same title -> must be available for User B!
    const bCheck = await userB.agent.get('/api/diaries/check-name?diaryName=Shared%20Title');
    expect(bCheck.status).toBe(200);
    expect(bCheck.body.available).toBe(true);

    // User B creates an entry with the same title AND even tries spoofing owner in payload
    const bCreate = await userB.agent
      .post('/api/diaries')
      .set('X-CSRF-Token', userB.csrf)
      .send({
        owner: userA.user.id,
        diaryName: 'Shared Title',
        datetime: '2026-12-03',
        body: 'Private thoughts of User B',
      });
    expect(bCreate.status).toBe(201);
    const bEntryId = bCreate.body.entry.id;

    // Verify database stored User B as the actual owner
    const bDoc = await DiaryEntry.findById(bEntryId);
    expect(bDoc.owner.toString()).toBe(userB.user.id);

    // User B listing does NOT include User A's entry
    const bList = await userB.agent.get('/api/diaries');
    expect(bList.body.entries).toHaveLength(1);
    expect(bList.body.entries[0].id).toBe(bEntryId);

    // User B cannot read User A's entry
    const bReadA = await userB.agent.get(`/api/diaries/${aEntryId}`);
    expect(bReadA.status).toBe(404);

    // User B cannot delete User A's entry
    const bDeleteA = await userB.agent
      .delete(`/api/diaries/${aEntryId}`)
      .set('X-CSRF-Token', userB.csrf);
    expect(bDeleteA.status).toBe(404);

    // Confirm User A's entry is completely intact
    const aRead = await userA.agent.get(`/api/diaries/${aEntryId}`);
    expect(aRead.status).toBe(200);
    expect(aRead.body.entry.body).toBe('Private thoughts of User A');
  });

  it('audits and backfills legacy records non-destructively', async () => {
    const db = mongoose.connection.db;
    const legacyDiaryId = new mongoose.Types.ObjectId();
    const legacyUserId = new mongoose.Types.ObjectId();

    await db.collection('diary_data').insertOne({
      _id: legacyDiaryId,
      diaryName: 'Legacy Entry',
      datetime: '2025-01-15',
      body: 'From Spring app',
    });

    await db.collection('user_data').insertOne({
      _id: legacyUserId,
      username: 'legacy_user',
      email: 'legacy@example.com',
      password: '$2a$10$legacyhashedpassword',
      diaries: [legacyDiaryId],
    });

    const drySummary = await runLegacyMigrationAudit({ db, dryRun: true });
    expect(drySummary.usersWithLegacyPasswordField).toBe(1);
    expect(drySummary.diariesBackfilledWithOwner).toBe(1);

    // Dry run must not mutate documents
    const diaryBefore = await db.collection('diary_data').findOne({ _id: legacyDiaryId });
    expect(diaryBefore.owner).toBeUndefined();

    // Apply non-destructive backfill
    const applySummary = await runLegacyMigrationAudit({ db, dryRun: false });
    expect(applySummary.diariesBackfilledWithOwner).toBe(1);

    const diaryAfter = await db.collection('diary_data').findOne({ _id: legacyDiaryId });
    expect(String(diaryAfter.owner)).toBe(String(legacyUserId));
    expect(diaryAfter.body).toBe('From Spring app');

    const userAfter = await db.collection('user_data').findOne({ _id: legacyUserId });
    expect(userAfter.passwordHash).toBe('$2a$10$legacyhashedpassword');
  });
});
