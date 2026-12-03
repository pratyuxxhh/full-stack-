/**
 * Non-destructive migration helper for legacy Spring/MongoDB records.
 *
 * Inspects `user_data` and `diary_data` for records created by the legacy
 * Spring Boot application (e.g., entries referenced in `user_data.diaries`
 * without an `owner` field on `diary_data`, or `password` field instead of `passwordHash`).
 *
 * Usage:
 *   DRY_RUN=true node src/scripts/migrateLegacy.js   (default: read-only audit)
 *   DRY_RUN=false node src/scripts/migrateLegacy.js  (applies non-destructive backfill only)
 */
import mongoose from 'mongoose';
import { getConfig } from '../config/env.js';

export async function runLegacyMigrationAudit({ db, dryRun = true } = {}) {
  const usersCollection = db.collection('user_data');
  const diariesCollection = db.collection('diary_data');

  const summary = {
    dryRun,
    usersTotal: await usersCollection.countDocuments(),
    diariesTotal: await diariesCollection.countDocuments(),
    usersWithLegacyPasswordField: 0,
    diariesBackfilledWithOwner: 0,
    orphanedDiariesWithoutOwner: 0,
    conflictingOwnerReferences: 0,
  };

  const users = await usersCollection.find({}).toArray();
  const ownerByDiaryId = new Map();

  for (const user of users) {
    if (user.password && !user.passwordHash) {
      summary.usersWithLegacyPasswordField += 1;
      if (!dryRun) {
        await usersCollection.updateOne(
          { _id: user._id, passwordHash: { $exists: false } },
          { $set: { passwordHash: user.password } }
        );
      }
    }

    if (Array.isArray(user.diaries)) {
      for (const diaryRef of user.diaries) {
        const refId = String(diaryRef?._id || diaryRef);
        if (ownerByDiaryId.has(refId) && ownerByDiaryId.get(refId) !== String(user._id)) {
          summary.conflictingOwnerReferences += 1;
        } else {
          ownerByDiaryId.set(refId, user._id);
        }
      }
    }
  }

  const diariesWithoutOwner = await diariesCollection
    .find({ owner: { $exists: false } })
    .toArray();

  for (const diary of diariesWithoutOwner) {
    const inferredOwnerId = ownerByDiaryId.get(String(diary._id));
    if (!inferredOwnerId) {
      summary.orphanedDiariesWithoutOwner += 1;
      continue;
    }

    summary.diariesBackfilledWithOwner += 1;
    if (!dryRun) {
      await diariesCollection.updateOne(
        { _id: diary._id, owner: { $exists: false } },
        { $set: { owner: inferredOwnerId } }
      );
    }
  }

  return summary;
}

if (process.argv[1] && process.argv[1].endsWith('migrateLegacy.js')) {
  const config = getConfig();
  const dryRun = process.env.DRY_RUN !== 'false';
  mongoose
    .connect(config.mongodbUri)
    .then(async () => {
      const summary = await runLegacyMigrationAudit({
        db: mongoose.connection.db,
        dryRun,
      });
      console.log('Legacy migration audit result:', JSON.stringify(summary, null, 2));
      await mongoose.disconnect();
    })
    .catch((err) => {
      console.error('Migration audit failed:', err.message);
      process.exit(1);
    });
}
