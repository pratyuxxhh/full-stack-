import mongoose from 'mongoose';

const diaryEntrySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    diaryName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    datetime: {
      type: String,
      required: true,
    },
    body: {
      type: String,
      required: true,
      maxlength: 50000,
    },
  },
  {
    collection: 'diary_data',
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Enforce per-user diaryName uniqueness and optimize per-user sorted listing
diaryEntrySchema.index({ owner: 1, diaryName: 1 }, { unique: true });
diaryEntrySchema.index({ owner: 1, datetime: -1, createdAt: -1 });

export const DiaryEntry =
  mongoose.models.DiaryEntry || mongoose.model('DiaryEntry', diaryEntrySchema);
