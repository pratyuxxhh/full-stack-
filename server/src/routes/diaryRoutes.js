import { Router } from 'express';
import mongoose from 'mongoose';
import { DiaryEntry } from '../models/DiaryEntry.js';
import { requireAuth } from '../middleware/auth.js';
import { normalizeString, validateDiaryEntryInput } from '../utils/validation.js';

export function createDiaryRouter() {
  const router = Router();

  // Every diary route requires an authenticated session
  router.use(requireAuth);

  // List only the authenticated user's entries
  router.get('/diaries', async (req, res, next) => {
    try {
      const entries = await DiaryEntry.find({ owner: req.session.userId })
        .select('diaryName datetime createdAt updatedAt')
        .sort({ datetime: -1, createdAt: -1 })
        .lean();

      return res.json({
        entries: entries.map((entry) => ({
          id: entry._id.toString(),
          diaryName: entry.diaryName,
          datetime: entry.datetime,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        })),
      });
    } catch (err) {
      return next(err);
    }
  });

  // Scoped uniqueness check for the authenticated user only
  router.get('/diaries/check-name', async (req, res, next) => {
    try {
      const diaryName = normalizeString(req.query.diaryName);
      if (!diaryName) {
        return res.json({
          valid: false,
          available: false,
          message: 'Entry title is required.',
        });
      }
      if (diaryName.length > 120) {
        return res.json({
          valid: false,
          available: false,
          message: 'Entry title must be 120 characters or fewer.',
        });
      }

      const existing = await DiaryEntry.exists({
        owner: req.session.userId,
        diaryName,
      });

      if (existing) {
        return res.json({
          valid: true,
          available: false,
          message: 'You already have an entry with this title. Please choose a different title.',
        });
      }

      return res.json({
        valid: true,
        available: true,
        message: 'Title is available.',
      });
    } catch (err) {
      return next(err);
    }
  });

  // Create a new entry owned exclusively by the authenticated user
  router.post('/diaries', async (req, res, next) => {
    try {
      const validation = validateDiaryEntryInput(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        });
      }

      const { diaryName, datetime, body } = validation.data;
      const existing = await DiaryEntry.exists({
        owner: req.session.userId,
        diaryName,
      });

      if (existing) {
        return res.status(409).json({
          error: 'You already have an entry with this title. Please choose a different title.',
          fieldErrors: {
            diaryName:
              'You already have an entry with this title. Please choose a different title.',
          },
        });
      }

      const entry = await DiaryEntry.create({
        owner: req.session.userId,
        diaryName,
        datetime,
        body,
      });

      return res.status(201).json({
        message: 'Diary entry saved.',
        entry: {
          id: entry._id.toString(),
          diaryName: entry.diaryName,
          datetime: entry.datetime,
          body: entry.body,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        },
      });
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({
          error: 'You already have an entry with this title. Please choose a different title.',
          fieldErrors: {
            diaryName:
              'You already have an entry with this title. Please choose a different title.',
          },
        });
      }
      return next(err);
    }
  });

  // Read a single entry only if owned by the authenticated user
  router.get('/diaries/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: 'Diary entry not found.' });
      }

      const entry = await DiaryEntry.findOne({
        _id: id,
        owner: req.session.userId,
      }).lean();

      if (!entry) {
        return res.status(404).json({ error: 'Diary entry not found.' });
      }

      return res.json({
        entry: {
          id: entry._id.toString(),
          diaryName: entry.diaryName,
          datetime: entry.datetime,
          body: entry.body,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // Delete an entry only if owned by the authenticated user
  router.delete('/diaries/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: 'Diary entry not found.' });
      }

      const deleted = await DiaryEntry.findOneAndDelete({
        _id: id,
        owner: req.session.userId,
      });

      if (!deleted) {
        return res.status(404).json({ error: 'Diary entry not found.' });
      }

      return res.json({
        message: 'Diary entry deleted.',
        deletedId: id,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
