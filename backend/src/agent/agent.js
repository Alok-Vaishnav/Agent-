import { agentSystemPrompt } from '../prompts/agentSystemPrompt.js';
import { AgentServiceError } from '../services/aiServiceError.js';
import { generateAiResponse } from '../services/aiService.js';

function buildPrompt(input) {
  return [
    'Analyze the following user submission and return the required structured response.',
    `Natural-language request: ${input.request?.trim() || '(not provided)'}`,
    `Programming language: ${input.language?.trim() || '(not provided)'}`,
    `Code: ${input.code?.trim() || '(not provided)'}`,
    `Text: ${input.text?.trim() || '(not provided)'}`,
    `Error message: ${input.errorMessage?.trim() || '(not provided)'}`,
  ].join('\n\n');
}

function normalizeResponse(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new AgentServiceError('The AI service returned an unexpected response. Please try again.', 502);
  }

  const isString = (value) => typeof value === 'string';
  if (
    !parsed || typeof parsed !== 'object' || Array.isArray(parsed)
    || !isString(parsed.detectedTask)
    || !isString(parsed.summary)
    || !Array.isArray(parsed.identifiedProblems)
    || !parsed.identifiedProblems.every(isString)
    || !isString(parsed.explanation)
    || !isString(parsed.suggestedSolution)
    || !(parsed.correctedCode === null || isString(parsed.correctedCode))
    || !Array.isArray(parsed.improvementSuggestions)
    || !parsed.improvementSuggestions.every(isString)
  ) {
    throw new AgentServiceError('The AI service returned an unexpected response. Please try again.', 502);
  }

  return {
    detectedTask: parsed.detectedTask,
    summary: parsed.summary,
    identifiedProblems: parsed.identifiedProblems,
    explanation: parsed.explanation,
    suggestedSolution: parsed.suggestedSolution,
    correctedCode: parsed.correctedCode,
    improvementSuggestions: parsed.improvementSuggestions,
  };
}

export async function processAgentRequest(input) {
  const raw = await generateAiResponse(buildPrompt(input), agentSystemPrompt, input.provider, input.model);
  return normalizeResponse(raw);
}
