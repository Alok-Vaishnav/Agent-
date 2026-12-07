import { config } from '../config/env.js';
import { AgentServiceError } from './aiServiceError.js';
import { log, logError } from '../utils/logger.js';

const NVIDIA_CHAT_COMPLETIONS_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const NVIDIA_STATUS_URL = 'https://integrate.api.nvidia.com/v1/status/';

export { AgentServiceError } from './aiServiceError.js';

function logNvidiaFailure(status, model = config.nvidiaModel, requestId) {
  if (status === 429 || status === 503) {
    log('WARN', requestId, 'NVIDIA', 'Provider is temporarily unavailable.', { status, model });
  } else if (status === 401 || status === 403) {
    log('ERROR', requestId, 'NVIDIA', 'Provider authentication failed.', { status });
  } else if (status === 404) {
    log('ERROR', requestId, 'NVIDIA', 'Configured model was not found.', { model, status });
  } else {
    log('ERROR', requestId, 'NVIDIA', 'Provider API request failed.', { status: status || 'network', model });
  }
}

export async function generateNvidiaResponse(contents, systemInstruction, model, context = {}) {
  if (!config.nvidiaApiKey) {
    log('WARN', context.requestId, 'NVIDIA', 'Provider API key is not configured.');
    throw new AgentServiceError('NVIDIA is not configured. Set NVIDIA_API_KEY in the backend environment.', 503);
  }

  log('INFO', context.requestId, 'NVIDIA', 'Provider selected.');
  log('INFO', context.requestId, 'NVIDIA', 'Model selected.', { model });
  const startedAt = Date.now();
  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), 30_000);
  let response;
  try {
    log('INFO', context.requestId, 'NVIDIA', 'API request started.');
    log('INFO', context.requestId, 'NVIDIA', 'Waiting for model response.');
    const payload = {
      model,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: contents },
      ],
      temperature: 0.2,
      max_tokens: 4096,
      stream: false,
    };
    if (model === 'nvidia/nemotron-3.5-super-vl-120b-a12b') payload.response_format = { type: 'json_object' };
    response = await fetch(NVIDIA_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.nvidiaApiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: abortController.signal,
    });
    while (response.status === 202) {
      const requestId = response.headers.get('NVCF-REQID');
      if (!requestId) throw new AgentServiceError('NVIDIA returned a pending response without a request ID.', 502);
      log('INFO', context.requestId, 'NVIDIA', 'Model response is pending; polling provider status.');
      await new Promise((resolve) => setTimeout(resolve, 500));
      response = await fetch(`${NVIDIA_STATUS_URL}${encodeURIComponent(requestId)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${config.nvidiaApiKey}`,
          Accept: 'application/json',
        },
        signal: abortController.signal,
      });
    }
  } catch (error) {
    const isTimeout = error?.name === 'AbortError' || error?.name === 'TimeoutError';
    logError(context.requestId, 'NVIDIA', 'API request failed.', error, { durationMs: Date.now() - startedAt, category: isTimeout ? 'timeout' : 'network' });
    if (isTimeout) {
      throw new AgentServiceError('NVIDIA AI took too long to respond. Please try again.', 504);
    }
    throw new AgentServiceError('Could not connect to NVIDIA API. Check the connection and try again.', 502);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    logNvidiaFailure(response.status, model, context.requestId);
    log('ERROR', context.requestId, 'NVIDIA', 'API request failed.', { status: response.status, durationMs: Date.now() - startedAt });
    if (response.status === 429 || response.status === 503) {
      throw new AgentServiceError('NVIDIA AI is temporarily unavailable due to high demand. Please try again shortly.', 503);
    }
    if (response.status === 401 || response.status === 403) {
      throw new AgentServiceError('The AI service could not authenticate. Check NVIDIA_API_KEY.', 503);
    }
    if (response.status === 404) {
      throw new AgentServiceError(`NVIDIA model "${model}" was not found. Set NVIDIA_MODEL to a supported model ID.`, 500);
    }
    throw new AgentServiceError('The AI service could not complete the request. Please try again.', 502);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new AgentServiceError('The AI service returned an unexpected response. Please try again.', 502);
  }
  const text = payload?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    log('ERROR', context.requestId, 'NVIDIA', 'Response processing failed: provider returned empty content.', { model });
    throw new AgentServiceError('NVIDIA returned an empty response.', 502);
  }
  log('INFO', context.requestId, 'NVIDIA', 'Model response received.', { durationMs: Date.now() - startedAt, responseCharacters: text.length });
  log('INFO', context.requestId, 'NVIDIA', 'Response processing completed.');
  return text;
}

export const generateAgentResponse = generateNvidiaResponse;
