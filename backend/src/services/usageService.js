import { DailyUsage } from '../models/DailyUsage.js';

export const DAILY_QUESTION_LIMIT = 20;

export class DailyLimitError extends Error {
  constructor(usage) {
    super('Daily AI question limit reached. Try again after midnight UTC.');
    this.name = 'DailyLimitError';
    this.statusCode = 429;
    this.expose = true;
    this.usage = usage;
  }
}

function currentDateKey() {
  return new Date().toISOString().slice(0, 10);
}

function expiryFor(dateKey) {
  const nextDay = new Date(`${dateKey}T00:00:00.000Z`);
  nextDay.setUTCDate(nextDay.getUTCDate() + 31);
  return nextDay;
}

function toUsage(record, dateKey = currentDateKey()) {
  const used = record?.usedCount || 0;
  const pending = record?.pendingCount || 0;
  return {
    date: dateKey,
    limit: DAILY_QUESTION_LIMIT,
    used,
    pending,
    remaining: Math.max(0, DAILY_QUESTION_LIMIT - used - pending),
    resetsAt: new Date(`${dateKey}T00:00:00.000Z`).toISOString().replace(dateKey, nextDateKey(dateKey)),
  };
}

function nextDateKey(dateKey) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

async function tryReserve(userId, dateKey) {
  return DailyUsage.findOneAndUpdate(
    { userId, dateKey, $expr: { $lt: [{ $add: ['$usedCount', '$pendingCount'] }, DAILY_QUESTION_LIMIT] } },
    { $inc: { pendingCount: 1 } },
    { returnDocument: 'after' },
  );
}

export async function getUsage(userId, dateKey = currentDateKey()) {
  const record = await DailyUsage.findOne({ userId, dateKey }).lean();
  return toUsage(record, dateKey);
}

export async function reserveQuestion(userId) {
  const dateKey = currentDateKey();
  let record = await tryReserve(userId, dateKey);
  if (record) return { record, dateKey };

  try {
    record = await DailyUsage.create({
      userId,
      dateKey,
      usedCount: 0,
      pendingCount: 1,
      expiresAt: expiryFor(dateKey),
    });
    return { record, dateKey };
  } catch (error) {
    if (error?.code !== 11000) throw error;
    record = await tryReserve(userId, dateKey);
    if (record) return { record, dateKey };
    throw new DailyLimitError(await getUsage(userId, dateKey));
  }
}

export async function completeQuestion(userId, dateKey) {
  const record = await DailyUsage.findOneAndUpdate(
    { userId, dateKey, pendingCount: { $gt: 0 } },
    { $inc: { pendingCount: -1, usedCount: 1 } },
    { returnDocument: 'after' },
  );
  if (!record) throw new Error('Could not finalize the AI question usage record.');
  return toUsage(record, dateKey);
}

export async function releaseQuestion(userId, dateKey) {
  await DailyUsage.findOneAndUpdate(
    { userId, dateKey, pendingCount: { $gt: 0 } },
    { $inc: { pendingCount: -1 } },
    { returnDocument: 'after' },
  );
}
