import { getConversation, listConversations } from '../services/conversationService.js';
import { log } from '../utils/logger.js';

export async function getConversations(req, res, next) {
  try {
    log('INFO', req.requestId, 'DATABASE', 'Conversation retrieval started.');
    const conversations = await listConversations(req.user.id);
    log('INFO', req.requestId, 'DATABASE', 'Conversation retrieval successful.', { count: conversations.length });
    return res.status(200).json({ status: 'success', data: conversations });
  } catch (error) {
    return next(error);
  }
}

export async function getConversationById(req, res, next) {
  try {
    log('INFO', req.requestId, 'DATABASE', 'Conversation retrieval started.');
    const conversation = await getConversation(req.user.id, req.params.id);
    if (!conversation) return res.status(404).json({ status: 'error', message: 'Conversation not found.' });
    log('INFO', req.requestId, 'DATABASE', 'Conversation retrieval successful.', { messageCount: conversation.messages.length });
    return res.status(200).json({ status: 'success', data: conversation });
  } catch (error) {
    return next(error);
  }
}
