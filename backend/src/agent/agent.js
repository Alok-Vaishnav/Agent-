import { agentSystemPrompt } from '../prompts/agentSystemPrompt.js';
import { AgentServiceError } from '../services/aiServiceError.js';
import { generateAiResponse } from '../services/aiService.js';
import { log, logError } from '../utils/logger.js';

function buildPrompt(input) {
  return [
    `Selected task: ${input.task || 'auto'}.`,
    'Analyze the complete submission. Preserve behavior and interfaces where possible. Do not execute the submitted code or claim that it was run.',
    `Natural-language request: ${input.request?.trim() || '(not provided)'}`,
    `Programming language: ${input.language?.trim() || '(not provided)'}`,
    `Code: ${input.code?.trim() || '(not provided)'}`,
    `Text: ${input.text?.trim() || '(not provided)'}`,
    `Error message: ${input.errorMessage?.trim() || '(not provided)'}`,
  ].join('\n\n');
}

function normalizeResponse(raw, context = {}) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    log('ERROR', context.requestId, 'AGENT', 'JSON parsing failed.');
    throw new AgentServiceError('The AI service returned an unexpected response. Please try again.', 502);
  }
  log('INFO', context.requestId, 'AGENT', 'JSON parsing successful.');
  log('INFO', context.requestId, 'AGENT', 'Response schema validation started.');

  const isString = (value) => typeof value === 'string';
  const isProblem = (problem) => problem && typeof problem === 'object'
    && (problem.line === null || (Number.isInteger(problem.line) && problem.line > 0))
    && ['low', 'medium', 'high'].includes(problem.severity)
    && ['definite', 'possible'].includes(problem.certainty)
    && isString(problem.description);
  if (
    !parsed || typeof parsed !== 'object' || Array.isArray(parsed)
    || !isString(parsed.detectedTask)
    || !isString(parsed.summary)
    || !Array.isArray(parsed.problems)
    || !parsed.problems.every(isProblem)
    || !isString(parsed.explanation)
    || !isString(parsed.suggestedSolution)
    || !(parsed.correctedCode === null || isString(parsed.correctedCode))
    || !Array.isArray(parsed.improvementSuggestions)
    || !parsed.improvementSuggestions.every(isString)
    || typeof parsed.needsClarification !== 'boolean'
    || !parsed.verification || parsed.verification.status !== 'not_run'
    || !isString(parsed.verification.message)
  ) {
    log('ERROR', context.requestId, 'AGENT', 'Response schema validation failed.');
    throw new AgentServiceError('The AI service returned an unexpected response. Please try again.', 502);
  }
  if (inputRequiresCorrection(context) && parsed.correctedCode === null && !parsed.needsClarification) {
    log('ERROR', context.requestId, 'AGENT', 'Required corrected code was missing.');
    throw new AgentServiceError('The AI service did not provide corrected code for this fix request.', 502);
  }
  log('INFO', context.requestId, 'AGENT', 'Response schema validation successful.');
  log('INFO', context.requestId, 'AGENT', 'Problems extracted.', { problemCount: parsed.problems.length });
  if (parsed.correctedCode) log('INFO', context.requestId, 'AGENT', 'Corrected code received.', { codeCharacters: parsed.correctedCode.length });

  return {
    detectedTask: parsed.detectedTask,
    summary: parsed.summary,
    identifiedProblems: Array.isArray(parsed.identifiedProblems) && parsed.identifiedProblems.every(isString)
      ? parsed.identifiedProblems : parsed.problems.map((problem) => problem.description),
    problems: parsed.problems,
    explanation: parsed.explanation,
    suggestedSolution: parsed.suggestedSolution,
    correctedCode: parsed.correctedCode,
    improvementSuggestions: parsed.improvementSuggestions,
    needsClarification: parsed.needsClarification,
    verification: parsed.verification,
  };
}

function inputRequiresCorrection(context) {
  return context.task === 'fix_bugs' && context.hasCode;
}

export async function processAgentRequest(input, context = {}) {
  const startedAt = Date.now();
  log('INFO', context.requestId, 'AGENT', 'Provider selected.', { provider: input.provider, model: input.model, task: input.task });
  log('INFO', context.requestId, input.provider === 'nvidia' ? 'NVIDIA' : 'GEMINI', 'API request started.');
  try {
    const raw = await generateAiResponse(buildPrompt(input), agentSystemPrompt, input.provider, input.model, context);
    log('INFO', context.requestId, 'AGENT', 'Raw model response received.', { responseCharacters: raw.length });
    log('INFO', context.requestId, 'AGENT', 'JSON parsing started.');
    const result = normalizeResponse(raw, { ...context, task: input.task, hasCode: Boolean(input.code?.trim()) });
    log('INFO', context.requestId, 'AGENT', 'Final response prepared.', { problemCount: result.problems.length, correctedCode: Boolean(result.correctedCode), durationMs: Date.now() - startedAt });
    return result;
  } catch (error) {
    logError(context.requestId, 'AGENT', 'Request processing failed.', error, { durationMs: Date.now() - startedAt });
    throw error;
  }
}
