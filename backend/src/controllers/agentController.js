import { randomUUID } from 'node:crypto';
import { processAgentRequest } from '../agent/agent.js';
import { config } from '../config/env.js';
import {
  completeQuestion,
  DailyLimitError,
  releaseQuestion,
  reserveQuestion,
} from '../services/usageService.js';
import { saveConversationTurn } from '../services/conversationService.js';
import { AgentServiceError } from '../services/aiServiceError.js';
import { validateAgentRequest } from '../validators/agentRequestValidator.js';
import { log, logError } from '../utils/logger.js';

function conversationTitle(input) {
  const title = (input.userText || input.request)?.trim().split('\n')[0] || input.task?.replaceAll('_', ' ') || 'Code request';
  return title.length > 100 ? `${title.slice(0, 97)}…` : title;
}

export async function askAgent(req, res, next) {
  const requestStartedAt = Date.now();
  const requestId = req.requestId;
  log('INFO', requestId, 'AGENT', 'Incoming AI request.');
  log('INFO', requestId, 'AGENT', 'Request ID generated.');
  log('INFO', requestId, 'AGENT', 'Authenticated user verified.');
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  log('INFO', requestId, 'AGENT', 'Request payload received.', {
    userId: req.user.id,
    provider: body.provider || config.defaultAiProvider,
    model: body.model || (body.provider === 'nvidia' ? config.nvidiaModel : config.geminiModel),
    task: body.task || 'auto',
    language: body.language || 'unspecified',
    codeCharacters: typeof body.code === 'string' ? body.code.length : 0,
    instructionCharacters: typeof body.request === 'string' ? body.request.length : 0,
  });
  log('INFO', requestId, 'AGENT', 'Request validation started.');
  const validation = validateAgentRequest(req.body);
  if (!validation.valid) {
    log('WARN', requestId, 'VALIDATION', 'Invalid request payload.', { reason: validation.message });
    return res.status(400).json({ status: 'error', message: validation.message, requestId });
  }
  const input = validation.data;
  const provider = input.provider || config.defaultAiProvider;
  const model = input.model || (provider === 'nvidia' ? config.nvidiaModel : config.geminiModel);
  const conversationId = input.conversationId || randomUUID();
  log('INFO', requestId, 'AGENT', 'Request validation successful.');

  let reservation;
  try {
    log('INFO', requestId, 'QUOTA', 'Checking user daily usage.');
    reservation = await reserveQuestion(req.user.id);
    log('INFO', requestId, 'QUOTA', 'Usage check successful.');
    log('INFO', requestId, 'QUOTA', 'Request permitted.');
  } catch (error) {
    if (error instanceof DailyLimitError) {
      log('WARN', requestId, 'QUOTA', 'Daily usage limit reached.');
      return res.status(429).json({ status: 'error', message: error.message, usage: error.usage, requestId });
    }
    logError(requestId, 'QUOTA', 'Unable to verify daily usage.', error);
    return next(error);
  }

  let stage = 'AI generation';
  let usageUpdated = false;
  try {
    const aiStartedAt = Date.now();
    const result = await processAgentRequest({ ...input, provider, model }, { requestId });
    const aiDurationMs = Date.now() - aiStartedAt;
    stage = 'conversation persistence';
    log('INFO', requestId, 'DATABASE', 'Saving conversation.');
    await saveConversationTurn({
      userId: req.user.id,
      conversationId,
      title: conversationTitle(input),
      userMessage: {
        role: 'user',
        text: input.userText || input.text || input.request || '',
        code: input.code || '',
        language: input.language || '',
        errorMessage: input.errorMessage || '',
        task: input.task,
        provider,
        model,
      },
      assistantMessage: { role: 'assistant', text: result.summary, task: input.task, provider, model, response: result },
    });
    log('INFO', requestId, 'DATABASE', 'Conversation saved successfully.', { conversationId });

    stage = 'quota update';
    const usage = await completeQuestion(req.user.id, reservation.dateKey);
    usageUpdated = true;
    log('INFO', requestId, 'QUOTA', 'Usage updated successfully.', { used: usage.used, remaining: usage.remaining });
    log('INFO', requestId, 'AGENT', 'Final response prepared.');
    log('INFO', requestId, 'AI AGENT', 'REQUEST COMPLETED SUCCESSFULLY', {
      provider, model, task: result.detectedTask, language: input.language || 'unspecified',
      problemCount: result.problems.length, correctedCode: result.correctedCode ? 'present' : 'not applicable',
      aiDurationMs, databaseSave: 'success', quotaUpdate: 'success', conversationId,
    });
    return res.status(200).json({ status: 'success', data: result, usage, conversationId, requestId });
  } catch (error) {
    if (!usageUpdated) {
      try {
        await releaseQuestion(req.user.id, reservation.dateKey);
        log('INFO', requestId, 'QUOTA', 'Pending usage reservation released.');
      } catch (releaseError) {
        logError(requestId, 'QUOTA', 'Failed to release pending usage reservation.', releaseError);
      }
    }
    if (stage === 'conversation persistence') {
      logError(requestId, 'DATABASE', 'Conversation could not be saved.', error, { durationMs: Date.now() - requestStartedAt });
      error = new AgentServiceError('The AI response was generated, but the conversation could not be saved. Please try again.', 503);
    } else if (stage === 'quota update') {
      logError(requestId, 'QUOTA', 'Usage update failed after conversation save.', error);
    }
    return next(error);
  }
}
