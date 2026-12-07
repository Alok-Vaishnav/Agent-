import { config } from '../config/env.js';
import { AgentServiceError } from './aiServiceError.js';
import { log, logError } from '../utils/logger.js';

export async function generateGeminiResponse(contents, systemInstruction, model, context = {}) {
  if (!config.geminiApiKey) {
    log('WARN', context.requestId, 'GEMINI', 'Provider API key is not configured.');
    throw new AgentServiceError('Gemini is not configured. Set GEMINI_API_KEY in the backend environment.', 503);
  }

  log('INFO', context.requestId, 'GEMINI', 'Provider selected.');
  log('INFO', context.requestId, 'GEMINI', 'Model selected.', { model });
  const startedAt = Date.now();
  let response;
  try {
    log('INFO', context.requestId, 'GEMINI', 'API request started.');
    log('INFO', context.requestId, 'GEMINI', 'Waiting for model response.');
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.geminiApiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: contents }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 4096,
          responseMimeType: 'application/json',
          responseJsonSchema: {
            type: 'OBJECT',
            properties: {
              detectedTask: { type: 'STRING' },
              summary: { type: 'STRING' },
              identifiedProblems: { type: 'ARRAY', items: { type: 'STRING' } },
              problems: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
                line: { type: 'INTEGER', nullable: true }, severity: { type: 'STRING', enum: ['low', 'medium', 'high'] },
                certainty: { type: 'STRING', enum: ['definite', 'possible'] }, description: { type: 'STRING' },
              }, required: ['line', 'severity', 'certainty', 'description'] } },
              explanation: { type: 'STRING' },
              suggestedSolution: { type: 'STRING' },
              correctedCode: { type: 'STRING', nullable: true },
              improvementSuggestions: { type: 'ARRAY', items: { type: 'STRING' } },
              needsClarification: { type: 'BOOLEAN' },
              verification: { type: 'OBJECT', properties: { status: { type: 'STRING', enum: ['not_run'] }, message: { type: 'STRING' } }, required: ['status', 'message'] },
            },
            required: ['detectedTask', 'summary', 'identifiedProblems', 'problems', 'explanation', 'suggestedSolution', 'correctedCode', 'improvementSuggestions', 'needsClarification', 'verification'],
          },
        },
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    logError(context.requestId, 'GEMINI', 'API request failed.', error, { durationMs: Date.now() - startedAt, category: error?.name || 'network' });
    if (error?.name === 'AbortError' || error?.name === 'TimeoutError') {
      throw new AgentServiceError('Gemini took too long to respond. Please try again.', 504);
    }
    throw new AgentServiceError('Could not connect to Google Gemini API. Check the connection and try again.', 502);
  }

  if (!response.ok) {
    log('ERROR', context.requestId, 'GEMINI', 'API request failed.', { status: response.status, durationMs: Date.now() - startedAt });
    if (response.status === 429 || response.status === 503) {
      throw new AgentServiceError('Gemini is temporarily unavailable due to high demand. Please try again shortly.', 503);
    }
    if (response.status === 401 || response.status === 403) {
      throw new AgentServiceError('Gemini could not authenticate. Check GEMINI_API_KEY on the backend.', 503);
    }
    if (response.status === 404) {
      throw new AgentServiceError(`Gemini model "${model}" was not found. Set GEMINI_MODEL to a supported model ID.`, 500);
    }
    throw new AgentServiceError('Gemini could not complete the request. Please try again.', 502);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new AgentServiceError('Gemini returned an unexpected response. Please try again.', 502);
  }
  const text = payload?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('');
  if (typeof text !== 'string' || !text.trim()) {
    log('ERROR', context.requestId, 'GEMINI', 'Response processing failed: provider returned empty content.');
    throw new AgentServiceError('Gemini returned an empty response.', 502);
  }
  log('INFO', context.requestId, 'GEMINI', 'Model response received.', { durationMs: Date.now() - startedAt, responseCharacters: text.length });
  log('INFO', context.requestId, 'GEMINI', 'Response processing completed.');
  return text;
}
