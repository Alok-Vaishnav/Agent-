import app from './app.js';
import { config } from './config/env.js';
import { connectDatabase } from './database/connect.js';
import { log, logError } from './utils/logger.js';

async function startServer() {
  log('INFO', undefined, 'SERVER', 'Starting AI Code Fix Agent backend.');
  log('INFO', undefined, 'SERVER', 'Environment configuration loaded.');
  log('INFO', undefined, 'SERVER', 'Express application initialized.');
  log('INFO', undefined, 'SERVER', 'Routes registered.');
  await connectDatabase();
  for (const [name, key, model] of [
    ['Gemini', config.geminiApiKey, config.geminiModel],
    ['NVIDIA', config.nvidiaApiKey, config.nvidiaModel],
  ]) {
    log(key ? 'INFO' : 'WARN', undefined, 'SERVER', key ? `${name} API key is present; provider connectivity will be checked on first request.` : `${name} provider is not configured; its API key is missing.`, key ? { model } : {});
  }
  app.listen(config.port, () => {
    log('INFO', undefined, 'SERVER', 'Server listening on configured port.', { port: config.port });
  });
}

startServer().catch((error) => {
  logError(undefined, 'SERVER', 'Backend startup failed.', error);
  process.exitCode = 1;
});
