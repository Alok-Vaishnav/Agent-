import { config } from '../config/env.js';

const levels = { INFO: 'log', WARN: 'warn', ERROR: 'error' };

function safeValue(value) {
  let text = String(value).replace(/[\r\n\t]/g, ' ');
  for (const secret of [config.geminiApiKey, config.nvidiaApiKey, config.mongoUri, config.jwtSecret]) {
    if (secret) text = text.split(secret).join('[redacted]');
  }
  return text
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[MongoDB connection redacted]')
    .replace(/(Bearer\s+)[^\s]+/gi, '$1[redacted]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[redacted]')
    .slice(0, 180);
}

export function log(level, requestId, component, event, metadata = {}) {
  const timestamp = new Date().toISOString().replace('T', ' ').replace('Z', ' UTC');
  const request = requestId || 'startup';
  const details = Object.entries(metadata)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${key}=${safeValue(value)}`)
    .join(' ');
  const message = `[${timestamp}] [${level}] [REQUEST:${request}] [${component}] ${event}${details ? ` ${details}` : ''}`;
  const method = levels[level] || 'log';
  console[method](message);
}

export function logError(requestId, component, event, error, metadata = {}) {
  let safeMessage = error instanceof Error ? error.message : String(error || 'Unknown error');
  for (const secret of [config.geminiApiKey, config.nvidiaApiKey, config.mongoUri, config.jwtSecret]) {
    if (secret) safeMessage = safeMessage.split(secret).join('[redacted]');
  }
  safeMessage = safeMessage
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[MongoDB connection redacted]')
    .replace(/(Bearer\s+)[^\s]+/gi, '$1[redacted]');
  log('ERROR', requestId, component, event, { ...metadata, error: safeMessage });
  if (process.env.NODE_ENV !== 'production' && error instanceof Error && error.stack) {
    let sanitizedStack = error.stack;
    for (const secret of [config.geminiApiKey, config.nvidiaApiKey, config.mongoUri, config.jwtSecret]) {
      if (secret) sanitizedStack = sanitizedStack.split(secret).join('[redacted]');
    }
    sanitizedStack = sanitizedStack
      .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[MongoDB connection redacted]')
      .replace(/(Bearer\s+)[^\s]+/gi, '$1[redacted]');
    console.error(sanitizedStack);
  }
}

