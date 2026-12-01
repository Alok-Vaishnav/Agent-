import { config } from '../config/env.js';

function safeErrorMessage(err) {
  let message = err instanceof Error ? err.message : 'Unknown error';

  for (const secret of [config.nvidiaApiKey, config.geminiApiKey, config.mongoUri, config.jwtSecret]) {
    if (secret) message = message.split(secret).join('[redacted]');
  }

  return message
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[MongoDB connection string redacted]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[redacted]');
}

export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || err.status || 500;
  const log = statusCode >= 500 ? console.error : console.warn;
  log(`[Backend] ${req.method} ${req.path} failed with ${statusCode} (${err.name || 'Error'}): ${safeErrorMessage(err)}`);

  res.status(statusCode).json({
    status: 'error',
    message: statusCode >= 500 && !err.expose ? 'Internal server error' : (err.message || 'Internal server error'),
  });
}
