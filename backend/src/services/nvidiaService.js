import { config } from '../config/env.js';
import { AgentServiceError } from './aiServiceError.js';

const NVIDIA_CHAT_COMPLETIONS_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

export { AgentServiceError } from './aiServiceError.js';

export function logNvidiaConfiguration() {
  if (!config.nvidiaApiKey) {
    console.error('[AI] NVIDIA API is not configured: NVIDIA_API_KEY is missing from backend/.env.');
    return;
  }
  console.log(`[AI] NVIDIA is configured for model "${config.nvidiaModel}". Live connection will be verified on the first AI request.`);
}

function logNvidiaFailure(status, model = config.nvidiaModel) {
  if (status === 429 || status === 503) {
    console.error(`[AI] NVIDIA API was reached, but the model is temporarily unavailable (HTTP ${status}).`);
  } else if (status === 401 || status === 403) {
    console.error(`[AI] NVIDIA API authentication failed (HTTP ${status}). Check NVIDIA_API_KEY.`);
  } else if (status === 404) {
    console.error(`[AI] NVIDIA API did not find the configured model "${model}".`);
  } else {
    console.error(`[AI] NVIDIA API request failed${status ? ` (HTTP ${status})` : ''}.`);
  }
}

export async function generateNvidiaResponse(contents, systemInstruction, requestedModel) {
  if (!config.nvidiaApiKey) {
    console.error('[AI] NVIDIA API is not configured: NVIDIA_API_KEY is missing from backend/.env.');
    throw new AgentServiceError('AI service is not configured. Set NVIDIA_API_KEY on the backend.', 503);
  }

  const model = requestedModel || config.nvidiaModel;
  let response;
  try {
    response = await fetch(NVIDIA_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.nvidiaApiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: contents },
        ],
        temperature: 0.2,
        max_tokens: 4096,
        stream: false,
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    const isTimeout = error?.name === 'AbortError' || error?.name === 'TimeoutError';
    logNvidiaFailure(undefined, model);
    if (isTimeout) {
      throw new AgentServiceError('The AI service took too long to respond. Please try again.', 504);
    }
    throw new AgentServiceError('The AI service could not complete the request. Please try again.', 502);
  }

  if (!response.ok) {
    logNvidiaFailure(response.status, model);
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
    console.error('[AI] NVIDIA API responded, but returned an empty response.');
    throw new AgentServiceError('The AI service returned an empty response.', 502);
  }
  console.log(`[AI] NVIDIA API connected; generated a response using model "${model}".`);
  return text;
}

export const generateAgentResponse = generateNvidiaResponse;
