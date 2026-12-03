# Legacy MongoDB Data Migration Guide

This document defines the safe, non-destructive process for retaining existing `user_data` and `diary_data` records when migrating from the legacy Spring Boot application to the MERN stack.

## Key Schema & Security Differences

1. **Collections retained:** `user_data` and `diary_data` keep their original collection names.
2. **Canonical ownership (`diary_data.owner`):**
   - Legacy records linked diaries via `user_data.diaries` arrays, and some service methods performed unscoped `diaryName` lookups.
   - The MERN API enforces strict ownership on every query using `DiaryEntry.owner` (`ObjectId` referencing `user_data._id`) and enforces a compound unique index on `{ owner: 1, diaryName: 1 }`.
3. **Password field (`user_data.passwordHash`):**
   - Legacy records may store the bcrypt hash under `password`. The MERN `User` model stores hashes under `passwordHash` (`select: false`).
4. **Exposed legacy credentials:**
   - Rotate the database credentials previously embedded in `src/main/resources/application.properties` before production cutover.

## Pre-Cutover Procedure

1. **Take a full backup** before any write operation:
   ```bash
   mongodump --uri="$MONGODB_URI" --out=./backup-pre-migration
   ```
2. **Run a read-only audit (`DRY_RUN=true`)** using `server/src/scripts/migrateLegacy.js`:
   ```bash
   npm --prefix server run migrate:check
   ```
   This reports:
   - `usersWithLegacyPasswordField`
   - `diariesBackfilledWithOwner` (entries referenced in `user_data.diaries` that lack `owner`)
   - `orphanedDiariesWithoutOwner` (entries with no `owner` and no referencing user)
   - `conflictingOwnerReferences` (entries referenced by multiple users — resolve manually before cutover)
3. **Verify zero conflicts or unresolved orphans**, then run the non-destructive backfill:
   ```bash
   DRY_RUN=false node server/src/scripts/migrateLegacy.js
   ```
   This only sets missing `owner` and `passwordHash` fields without deleting or overwriting existing fields.
4. **Verify indexes and run application smoke checks** before switching production traffic.
