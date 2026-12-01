import mongoose from 'mongoose';

const dailyUsageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  dateKey: { type: String, required: true },
  usedCount: { type: Number, required: true, default: 0, min: 0 },
  pendingCount: { type: Number, required: true, default: 0, min: 0 },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

dailyUsageSchema.index({ userId: 1, dateKey: 1 }, { unique: true });
dailyUsageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const DailyUsage = mongoose.model('DailyUsage', dailyUsageSchema);
