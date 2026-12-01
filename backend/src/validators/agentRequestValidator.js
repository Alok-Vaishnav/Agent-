import { config } from '../config/env.js';

const allowedFields = new Set(['request', 'code', 'text', 'language', 'errorMessage', 'provider', 'model']);
const maxFieldLength = 50_000;
const providerModels = {
  gemini: new Set(['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.5-flash-lite']),
  nvidia: new Set([
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
    'nvidia/nemotron-3.5-super-vl-120b-a12b',
    'z-ai/glm-5.3-flash',
  ]),
};

export function validateAgentRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be a JSON object.' };
  }

  const unknownField = Object.keys(body).find((key) => !allowedFields.has(key));
  if (unknownField) {
    return { valid: false, message: `Unknown field: ${unknownField}` };
  }

  for (const [field, value] of Object.entries(body)) {
    if (typeof value !== 'string') {
      return { valid: false, message: `The ${field} field must be a string.` };
    }
    if (value.length > maxFieldLength) {
      return { valid: false, message: `The ${field} field must be ${maxFieldLength} characters or fewer.` };
    }
  }

  if (body.provider !== undefined && !['gemini', 'nvidia'].includes(body.provider.toLowerCase())) {
    return { valid: false, message: 'Provider must be either "gemini" or "nvidia".' };
  }

  const provider = body.provider?.toLowerCase() || config.defaultAiProvider;
  if (body.model !== undefined && !providerModels[provider]?.has(body.model)) {
    return { valid: false, message: `Model is not supported for provider "${provider}".` };
  }

  const hasInput = ['request', 'code', 'text', 'errorMessage']
    .some((field) => typeof body[field] === 'string' && body[field].trim().length > 0);
  if (!hasInput) {
    return {
      valid: false,
      message: 'Provide at least one of request, code, text, or errorMessage.',
    };
  }

  return { valid: true, data: { ...body, provider: body.provider?.toLowerCase() } };
}
