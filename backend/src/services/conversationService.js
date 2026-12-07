import { Conversation } from '../models/Conversation.js';

export async function saveConversationTurn({ userId, conversationId, title, userMessage, assistantMessage }) {
  return Conversation.findOneAndUpdate(
    { userId, conversationId },
    {
      $set: { title },
      $push: { messages: { $each: [userMessage, assistantMessage], $slice: -40 } },
      $setOnInsert: { userId, conversationId },
    },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  );
}

export async function listConversations(userId) {
  return Conversation.find({ userId }).sort({ updatedAt: -1 }).limit(100)
    .select('conversationId title updatedAt').lean();
}

export async function getConversation(userId, conversationId) {
  return Conversation.findOne({ userId, conversationId }).lean();
}
