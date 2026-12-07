import { logError } from '../utils/logger.js';

export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || err.status || 500;
  const loggedError = err.type === 'entity.parse.failed' ? new Error('Invalid JSON payload.') : err;
  logError(req.requestId, 'HTTP', 'Request failed.', loggedError, { method: req.method, path: req.path, status: statusCode, category: err.name || 'Error' });

  res.status(statusCode).json({
    status: 'error',
    message: statusCode >= 500 && !err.expose ? 'Internal server error' : (err.type === 'entity.parse.failed' ? 'Request body must contain valid JSON.' : (err.message || 'Internal server error')),
    requestId: req.requestId,
  });
}
