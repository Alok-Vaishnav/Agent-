import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User } from '../models/User.js';

export const AUTH_COOKIE_NAME = 'ai_code_fix_session';

export const authCookieOptions = {
  httpOnly: true,
  secure: config.isProduction || config.cookieSameSite === 'none',
  sameSite: config.cookieSameSite,
  path: '/',
};

export function createAuthToken(userId) {
  return jwt.sign({}, config.jwtSecret, { subject: String(userId), expiresIn: '7d' });
}

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ status: 'error', message: 'Please log in to continue.' });
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.sub).select('_id name email').lean();
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Your session is no longer valid. Please log in again.' });
    }
    req.user = { id: String(user._id), name: user.name, email: user.email };
    return next();
  } catch {
    return res.status(401).json({ status: 'error', message: 'Your session is no longer valid. Please log in again.' });
  }
}
