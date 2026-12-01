import { config } from '../config/env.js';
import { AgentServiceError } from './aiServiceError.js';

export async function generateGeminiResponse(contents, systemInstruction, requestedModel) {
  if (!config.geminiApiKey) {
    throw new AgentServiceError('Gemini is not configured. Set GEMINI_API_KEY in the backend environment.', 503);
  }

  const model = requestedModel || config.geminiModel;
  let response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.geminiApiKey,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: contents }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 4096, responseMimeType: 'application/json' },
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    if (error?.name === 'AbortError' || error?.name === 'TimeoutError') {
      throw new AgentServiceError('Gemini took too long to respond. Please try again.', 504);
    }
    throw new AgentServiceError('Gemini could not complete the request. Please try again.', 502);
  }

  if (!response.ok) {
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
    throw new AgentServiceError('Gemini returned an empty response.', 502);
  }
  return text;
}
