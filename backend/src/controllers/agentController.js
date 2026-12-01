import { processAgentRequest } from '../agent/agent.js';
import {
  completeQuestion,
  DailyLimitError,
  releaseQuestion,
  reserveQuestion,
} from '../services/usageService.js';
import { validateAgentRequest } from '../validators/agentRequestValidator.js';

export async function askAgent(req, res, next) {
  const validation = validateAgentRequest(req.body);
  if (!validation.valid) {
    return res.status(400).json({ status: 'error', message: validation.message });
  }

  let reservation;
  try {
    reservation = await reserveQuestion(req.user.id);
  } catch (error) {
    if (error instanceof DailyLimitError) {
      return res.status(429).json({ status: 'error', message: error.message, usage: error.usage });
    }
    return next(error);
  }

  try {
    const result = await processAgentRequest(validation.data);
    const usage = await completeQuestion(req.user.id, reservation.dateKey);
    return res.status(200).json({ status: 'success', data: result, usage });
  } catch (error) {
    try {
      await releaseQuestion(req.user.id, reservation.dateKey);
    } catch {
      console.error('Failed to release an AI usage reservation.');
    }
    return next(error);
  }
}
