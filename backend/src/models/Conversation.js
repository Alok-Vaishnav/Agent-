import mongoose from 'mongoose';

const conversationMessageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  text: { type: String, default: '' },
  code: { type: String, default: '' },
  language: { type: String, default: '' },
  errorMessage: { type: String, default: '' },
  task: { type: String, default: '' },
  provider: { type: String, enum: ['gemini', 'nvidia'], default: 'gemini' },
  model: { type: String, default: '' },
  response: { type: mongoose.Schema.Types.Mixed, default: undefined },
  createdAt: { type: Date, default: Date.now },
}, { _id: false });

const conversationSchema = new mongoose.Schema({
  conversationId: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, maxlength: 120 },
  messages: { type: [conversationMessageSchema], default: [] },
}, { timestamps: true });

conversationSchema.index({ userId: 1, conversationId: 1 }, { unique: true });

export const Conversation = mongoose.models.Conversation || mongoose.model('Conversation', conversationSchema);
