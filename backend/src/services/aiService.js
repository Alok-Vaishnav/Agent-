import { config } from '../config/env.js';
import { AgentServiceError } from './aiServiceError.js';
import { generateNvidiaResponse } from './nvidiaService.js';
import { generateGeminiResponse } from './geminiService.js';

const providers = {
  gemini: generateGeminiResponse,
  nvidia: generateNvidiaResponse,
};

export async function generateAiResponse(contents, systemInstruction, requestedProvider, requestedModel, context = {}) {
  const provider = requestedProvider || config.defaultAiProvider;
  const generate = providers[provider];
  if (!generate) {
    throw new AgentServiceError('Unsupported AI provider. Choose "gemini" or "nvidia".', 400);
  }
  const model = requestedModel || (provider === 'gemini' ? config.geminiModel : config.nvidiaModel);
  return generate(contents, systemInstruction, model, { ...context, provider, model });
}
