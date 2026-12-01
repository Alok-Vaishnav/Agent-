import { config } from '../config/env.js';

export function requireClientOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin && origin !== config.clientOrigin) {
    return res.status(403).json({ status: 'error', message: 'This request origin is not allowed.' });
  }
  return next();
}
